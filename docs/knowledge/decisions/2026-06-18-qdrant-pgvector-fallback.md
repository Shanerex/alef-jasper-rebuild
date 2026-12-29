tags: [llm, infra]
DEC-003: Qdrant for vectors, PGVector as the fallback (2026-06-18)
- Context: RAG needs a vector store. Spring AI supports both.
- Decision: Qdrant for its clean local Docker story. PGVector is the documented fallback to drop a container.
- Why: Better local developer experience; a free cloud tier exists for later.
- Consequences: One extra container locally. Easy retreat to PGVector if footprint matters.
