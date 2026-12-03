create table batches (
  tenant_id uuid not null references tenants(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  program_id uuid not null,
  batch_ref text not null,
  classification text not null check (classification in ('SYNTHETIC', 'CUSTOMER')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  provider_id text not null,
  approved_at timestamptz not null,
  revision integer not null check (revision >= 1),
  status text not null default 'draft' check (status in ('draft', 'ready', 'review_requested', 'closed_complete', 'closed_with_exceptions')),
  current_run_id uuid,
  correction_of_close_id uuid,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id),
  unique (tenant_id, program_id, batch_ref),
  foreign key (tenant_id, program_id) references programs(tenant_id, id) on delete cascade
);

create table evidence_imports (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  kind text not null check (kind in ('approved', 'provider', 'receipts')),
  classification text not null check (classification in ('SYNTHETIC', 'CUSTOMER')),
  source_digest text not null,
  payload jsonb not null,
  row_count integer not null check (row_count >= 0),
  conflict_count integer not null default 0,
  batch_revision_before integer,
  batch_revision_after integer not null,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id, batch_id) references batches(tenant_id, id) on delete cascade
);
create index evidence_imports_replay_idx on evidence_imports (tenant_id, batch_id, kind, source_digest, created_at desc);

create table approved_payments (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  import_id uuid not null,
  payout_id text not null,
  expected_provider_ref text not null,
  approved_local_minor numeric(38,0) not null check (approved_local_minor > 0),
  network text not null check (network in ('stellar_public', 'stellar_testnet')),
  transaction_hash text not null,
  operation_id text not null,
  payer text not null,
  destination text not null,
  expected_usdc_atomic numeric(38,0) not null check (expected_usdc_atomic > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id, batch_id) references batches(tenant_id, id) on delete cascade,
  foreign key (tenant_id, import_id) references evidence_imports(tenant_id, id) on delete cascade
);
create unique index approved_active_payout_unique on approved_payments (tenant_id, batch_id, payout_id) where active;
create unique index approved_active_provider_ref_unique on approved_payments (tenant_id, batch_id, expected_provider_ref) where active;
create index approved_payments_batch_idx on approved_payments (tenant_id, batch_id, active);

create table provider_cashouts (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  import_id uuid not null,
  payout_id text not null,
  provider_ref text not null,
  cashout_id text not null,
  revision integer not null check (revision > 0),
  supersedes_revision integer,
  status text not null check (status in ('PAID', 'PENDING', 'FAILED')),
  event_at timestamptz not null,
  converted_usdc_atomic numeric(38,0),
  gross_local_minor numeric(38,0),
  fee_local_minor numeric(38,0),
  net_local_minor numeric(38,0),
  conflict boolean not null default false,
  conflict_reason text,
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id, batch_id) references batches(tenant_id, id) on delete cascade,
  foreign key (tenant_id, import_id) references evidence_imports(tenant_id, id) on delete cascade
);
create unique index provider_revision_unique on provider_cashouts (tenant_id, batch_id, cashout_id, revision) where not conflict;
create index provider_match_idx on provider_cashouts (tenant_id, batch_id, payout_id, provider_ref, cashout_id, revision desc);

create table receipt_observations (
  tenant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  batch_id uuid not null,
  import_id uuid not null,
  receipt_id text not null,
  revision integer not null check (revision > 0),
  supersedes_revision integer,
  payout_id text not null,
  provider_ref text not null,
  cashout_id text not null,
  observed_at timestamptz not null,
  net_local_minor numeric(38,0) not null check (net_local_minor >= 0),
  source_id text not null,
  source_class text not null check (source_class in ('recipient_receipt', 'independent_reviewer', 'partner_statement')),
  evidence_digest text not null,
  conflict boolean not null default false,
  conflict_reason text,
  created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  foreign key (tenant_id, batch_id) references batches(tenant_id, id) on delete cascade,
  foreign key (tenant_id, import_id) references evidence_imports(tenant_id, id) on delete cascade
);
create unique index receipt_revision_unique on receipt_observations (tenant_id, batch_id, receipt_id, revision) where not conflict;
create index receipt_match_idx on receipt_observations (tenant_id, batch_id, payout_id, provider_ref, cashout_id, revision desc);

create table idempotency_keys (
  tenant_id uuid not null references tenants(id) on delete cascade,
  actor_id uuid not null references users(id),
  scope text not null,
  key text not null,
  request_digest text not null,
  status_code integer,
  response jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (tenant_id, actor_id, scope, key)
);

alter table batches enable row level security;
alter table batches force row level security;
create policy batches_scope on batches using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table evidence_imports enable row level security;
alter table evidence_imports force row level security;
create policy evidence_imports_scope on evidence_imports using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table approved_payments enable row level security;
alter table approved_payments force row level security;
create policy approved_payments_scope on approved_payments using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table provider_cashouts enable row level security;
alter table provider_cashouts force row level security;
create policy provider_cashouts_scope on provider_cashouts using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table receipt_observations enable row level security;
alter table receipt_observations force row level security;
create policy receipt_observations_scope on receipt_observations using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());
alter table idempotency_keys enable row level security;
alter table idempotency_keys force row level security;
create policy idempotency_scope on idempotency_keys using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id());

grant select, insert, update, delete on batches to cashout_app;
grant select, insert, update, delete on evidence_imports to cashout_app;
grant select, insert, update, delete on approved_payments to cashout_app;
grant select, insert, update, delete on provider_cashouts to cashout_app;
grant select, insert, update, delete on receipt_observations to cashout_app;
grant select, insert, update, delete on idempotency_keys to cashout_app;
