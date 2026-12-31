tags: [payload, postgres, migrations, infra]
Payload uses its own database `alef_cms` on the existing Postgres server, not a schema inside `alef` (ALEF-015).
Why: full isolation from Flyway; `schemaName` is marked experimental in the Payload adapter; a second container adds a port and volume.
Cost: two databases until ALEF-017 drops `alef`. Schema push is off; only committed migrations change `alef_cms`.
