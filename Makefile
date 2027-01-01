# Convenience targets for the local database. The web app runs on the host (`cd web && npm run dev`).

.PHONY: db down logs

# Start Postgres, the only Docker service.
db:
	docker compose up -d db

down:
	docker compose down

logs:
	docker compose logs -f
