drop index if exists closes_batch_version_idx;
create unique index if not exists closes_batch_version_unique on closes (tenant_id, batch_id, version);
alter table benchmark_observations
  add constraint benchmark_observations_run_fk
  foreign key (tenant_id,run_id) references runs(tenant_id,id) on delete cascade;
