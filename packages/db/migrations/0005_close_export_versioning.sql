alter table closes add column if not exists version integer not null default 1 check (version >= 1);
alter table closes add column if not exists supersedes_close_id uuid;
create index if not exists closes_batch_version_idx on closes (tenant_id, batch_id, version desc);
