alter table benchmark_observations add column if not exists run_id uuid;
alter table benchmark_observations drop constraint if exists benchmark_observations_tenant_id_batch_id_payout_id_target__key;
create unique index if not exists benchmark_observations_run_key
  on benchmark_observations (tenant_id,batch_id,payout_id,target_at,run_id)
  where run_id is not null;
alter table benchmark_observations add column if not exists signed_offset_seconds integer;
alter table benchmark_observations add column if not exists request_digest text;
alter table benchmark_observations add column if not exists response_digest text;
