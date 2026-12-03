create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'cashout_app') then
    create role cashout_app login password 'cashout_app_dev_only';
  end if;
exception when duplicate_object then
    null;
end $$;

create or replace function current_tenant_id() returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.tenant_id', true), '')::uuid
$$;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  display_name text not null,
  created_at timestamptz not null default now(),
  disabled_at timestamptz
);
create unique index users_email_unique on users (lower(email));

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  csrf_token_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  rotated_from uuid references sessions(id)
);
create index sessions_user_idx on sessions (user_id, expires_at);

create table tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null,
  created_at timestamptz not null default now()
);

create table memberships (
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('operator', 'reviewer', 'admin', 'auditor')),
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);

create table programs (
  tenant_id uuid not null references tenants(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  program_ref text not null,
  provider_id text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  unique (tenant_id, program_ref)
);

create table policies (
  tenant_id uuid not null,
  program_id uuid not null,
  version integer not null check (version > 0),
  policy jsonb not null,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, program_id, version),
  foreign key (tenant_id, program_id) references programs(tenant_id, id) on delete cascade
);

create sequence job_fencing_seq;

create table jobs (
  tenant_id uuid not null references tenants(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  type text not null,
  status text not null default 'queued' check (status in ('queued', 'leased', 'succeeded', 'failed', 'dead')),
  payload jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  max_attempts integer not null default 4 check (max_attempts between 1 and 10),
  lease_owner text,
  lease_expires_at timestamptz,
  fencing_token bigint,
  run_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  last_error_code text,
  last_error_message text,
  primary key (tenant_id, id)
);
create index jobs_claim_idx on jobs (status, lease_expires_at, created_at);
create index jobs_tenant_type_idx on jobs (tenant_id, type, created_at);

alter table tenants enable row level security;
alter table tenants force row level security;
create policy tenants_scope on tenants
  using (id = current_tenant_id())
  with check (id = current_tenant_id());

alter table memberships enable row level security;
alter table memberships force row level security;
create policy memberships_scope on memberships
  using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

alter table programs enable row level security;
alter table programs force row level security;
create policy programs_scope on programs
  using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

alter table policies enable row level security;
alter table policies force row level security;
create policy policies_scope on policies
  using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

alter table jobs enable row level security;
alter table jobs force row level security;
create policy jobs_scope on jobs
  using (tenant_id = current_tenant_id())
  with check (tenant_id = current_tenant_id());

create or replace function tenant_scope_for_user(p_user_id uuid, p_slug text)
returns table(tenant_id uuid, slug text, name text, role text)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.slug, t.name, m.role
  from tenants t
  join memberships m on m.tenant_id = t.id
  where m.user_id = p_user_id and t.slug = p_slug
$$;

create or replace function memberships_for_user(p_user_id uuid)
returns table(tenant_id uuid, slug text, name text, role text)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.slug, t.name, m.role
  from memberships m
  join tenants t on t.id = m.tenant_id
  where m.user_id = p_user_id
  order by t.slug
$$;

create or replace function claim_next_job(p_worker_id text, p_lease_seconds integer)
returns setof jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_id uuid;
begin
  select j.tenant_id, j.id into v_tenant_id, v_id
  from jobs j
  where (
      j.status = 'queued'
      or (j.status = 'leased' and j.lease_expires_at is not null and j.lease_expires_at < now())
    )
    and j.attempts < j.max_attempts
  order by j.created_at
  limit 1
  for update skip locked;

  if v_id is null then
    return;
  end if;

  return query
  update jobs
  set status = 'leased',
      lease_owner = p_worker_id,
      lease_expires_at = now() + make_interval(secs => p_lease_seconds),
      fencing_token = nextval('job_fencing_seq'),
      attempts = attempts + 1,
      updated_at = now()
  where tenant_id = v_tenant_id and id = v_id
  returning *;
end;
$$;

grant usage on schema public to cashout_app;
grant select, insert, update on users to cashout_app;
grant select, insert, update on sessions to cashout_app;
grant select on tenants to cashout_app;
grant select, insert, update, delete on memberships to cashout_app;
grant select, insert, update, delete on programs to cashout_app;
grant select, insert, update, delete on policies to cashout_app;
grant select, insert, update, delete on jobs to cashout_app;
grant usage, select on sequence job_fencing_seq to cashout_app;
revoke all on function tenant_scope_for_user(uuid, text) from public;
revoke all on function memberships_for_user(uuid) from public;
revoke all on function claim_next_job(text, integer) from public;
grant execute on function tenant_scope_for_user(uuid, text) to cashout_app;
grant execute on function memberships_for_user(uuid) to cashout_app;
grant execute on function claim_next_job(text, integer) to cashout_app;
