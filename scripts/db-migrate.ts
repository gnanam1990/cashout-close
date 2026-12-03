import { applyMigrations, migrationDatabaseUrl } from "./db-migrate-lib";

const result = await applyMigrations(migrationDatabaseUrl());
console.log(JSON.stringify({ applied: result.applied, total: result.total }));
