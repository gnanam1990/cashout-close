create table chain_observations (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  payout_id text not null,
  network text not null,
  transaction_hash text not null,
  operation_id text not null,
  verified boolean not null,
  failure_reason text,
  amount_atomic numeric(38,0),
  observed_at timestamptz,
  operation_type text,
  adapter_mode text not null,
  raw_digest text not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  unique (tenant_id,batch_id,payout_id,network,transaction_hash,operation_id)
);

create table benchmark_observations (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  payout_id text not null,
  asset_id integer not null,
  currency text not null,
  target_at timestamptz not null,
  base_at timestamptz,
  quote_at timestamptz,
  rate numeric(38,18),
  rate_text text,
  status text not null check (status in ('usable','unusable')),
  failure_reason text,
  adapter_mode text not null,
  credit_count integer,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  unique (tenant_id,batch_id,payout_id,target_at)
);

create table runs (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  batch_revision integer not null,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed')),
  input_digest text not null,
  output_digest text,
  policy_fingerprint text not null,
  trigger_source text not null default 'manual',
  error_code text,
  error_message text,
  created_by uuid not null references users(id),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  unique (tenant_id,batch_id,input_digest)
);

create table row_results (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  run_id uuid not null,
  batch_id uuid not null,
  payout_id text not null,
  provider_ref text not null,
  approved_minor numeric(38,0) not null,
  settlement_status text not null,
  delivery_state text not null,
  benchmark_minor numeric(38,0),
  approval_to_benchmark_minor numeric(38,0),
  benchmark_to_gross_minor numeric(38,0),
  gross_minor numeric(38,0),
  fee_minor numeric(38,0),
  net_minor numeric(38,0),
  residual_minor numeric(38,0),
  approval_gap_minor numeric(38,0),
  reasons jsonb not null,
  explanation jsonb not null,
  primary key (tenant_id,id),
  foreign key (tenant_id,run_id) references runs(tenant_id,id) on delete cascade,
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  unique (tenant_id,run_id,payout_id)
);

create table exceptions (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  run_id uuid not null,
  batch_id uuid not null,
  payout_id text not null,
  reason_code text not null,
  state text not null default 'open' check (state in ('open','assigned','accepted','resolved')),
  owner_user_id uuid references users(id),
  note text,
  acted_by uuid references users(id),
  acted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,run_id) references runs(tenant_id,id) on delete cascade,
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  unique (tenant_id,run_id,payout_id,reason_code)
);

create table review_decisions (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  run_id uuid not null,
  action text not null check (action in ('request_review','accept_exceptions','close')),
  actor_id uuid not null references users(id),
  note text,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  foreign key (tenant_id,run_id) references runs(tenant_id,id) on delete cascade
);

create table closes (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  run_id uuid not null,
  batch_revision integer not null,
  status text not null check (status in ('closed_complete','closed_with_exceptions')),
  export_json jsonb not null,
  export_csv text not null,
  json_digest text not null,
  csv_digest text not null,
  rows_digest text not null,
  redaction_version integer not null default 1,
  corrected_by_close_id uuid,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  primary key (tenant_id,id),
  foreign key (tenant_id,batch_id) references batches(tenant_id,id) on delete cascade,
  foreign key (tenant_id,run_id) references runs(tenant_id,id) on delete cascade
);
create unique index closes_one_active on closes (tenant_id,batch_id) where corrected_by_close_id is null;

create table audit_events (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  actor_id uuid references users(id),
  action text not null,
  object_type text not null,
  object_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (tenant_id,id)
);

alter table chain_observations enable row level security;
alter table chain_observations force row level security;
create policy chain_scope on chain_observations using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table benchmark_observations enable row level security;
alter table benchmark_observations force row level security;
create policy benchmark_scope on benchmark_observations using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table runs enable row level security;
alter table runs force row level security;
create policy runs_scope on runs using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table row_results enable row level security;
alter table row_results force row level security;
create policy row_results_scope on row_results using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table exceptions enable row level security;
alter table exceptions force row level security;
create policy exceptions_scope on exceptions using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table review_decisions enable row level security;
alter table review_decisions force row level security;
create policy review_scope on review_decisions using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table closes enable row level security;
alter table closes force row level security;
create policy closes_scope on closes using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table audit_events enable row level security;
alter table audit_events force row level security;
create policy audit_scope on audit_events using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());

grant select, insert, update, delete on chain_observations to cashout_app;
grant select, insert, update, delete on benchmark_observations to cashout_app;
grant select, insert, update, delete on runs to cashout_app;
grant select, insert, update, delete on row_results to cashout_app;
grant select, insert, update, delete on exceptions to cashout_app;
grant select, insert, update, delete on review_decisions to cashout_app;
grant select, insert, update, delete on closes to cashout_app;
grant select, insert, update, delete on audit_events to cashout_app;
