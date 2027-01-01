# Convenience targets for the local stack.

.PHONY: infra-up up down logs pull-models

# Just the datastores + Ollama (the retired Spring stack's; the web app needs only `db`).
infra-up:
	docker compose up -d db qdrant redis ollama

# The whole Docker stack: db, api, worker, redis, qdrant, ollama. There is no web service:
# the web app runs on the host (`cd web && npm run dev`, see web/README.md).
up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

# Pull the local models into the running Ollama container.
pull-models:
	docker compose exec ollama ollama pull llama3.2
	docker compose exec ollama ollama pull nomic-embed-text
