tags: [docker, postgres, local-setup]
`docker compose up -d db` without `DB_PORT` recreates the container on 5432. If another project holds that port, the database stays down and every public page returns 500.
Set `DB_PORT` in a root `.env` (ignored by git) so each compose command uses the same port.
