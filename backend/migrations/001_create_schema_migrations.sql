CREATE TABLE IF NOT EXISTS schema_migrations (
  id varchar(255) PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
