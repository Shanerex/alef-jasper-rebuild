tags: [llm, security]
PITFALL-004: Free LLM tiers may train on your data, and billing can delete the free tier (2026-06-18)
- What happened: Gemini's free tier is generous but free-tier inputs may be used for training, and enabling billing on a project removes the free tier for that whole project.
- Takeaway: Never send confidential uploads through a free tier. Keep prototype and production in separate projects.
- How to apply: Route only non-sensitive Q&A through a free tier; gate uploads to a paid/private model.
