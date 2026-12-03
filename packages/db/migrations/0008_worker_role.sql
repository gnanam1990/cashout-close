do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'cashout_worker') then
    create role cashout_worker login password 'cashout_worker_dev_only';
  end if;
exception when duplicate_object or unique_violation then
  null;
end $$;

grant usage on schema public to cashout_worker;
grant select, insert, update, delete on jobs to cashout_worker;
grant select, insert, update, delete on batches to cashout_worker;
grant select on programs to cashout_worker;
grant select on policies to cashout_worker;
grant select on approved_payments to cashout_worker;
grant select on provider_cashouts to cashout_worker;
grant select on receipt_observations to cashout_worker;
grant select, insert, update, delete on chain_observations to cashout_worker;
grant select, insert, update, delete on benchmark_observations to cashout_worker;
grant select, insert, update, delete on runs to cashout_worker;
grant select, insert, update, delete on row_results to cashout_worker;
grant select, insert, update, delete on exceptions to cashout_worker;
grant insert on audit_events to cashout_worker;
grant usage, select on sequence job_fencing_seq to cashout_worker;
grant execute on function claim_next_job(text, integer) to cashout_worker;
revoke execute on function claim_next_job(text, integer) from cashout_app;
