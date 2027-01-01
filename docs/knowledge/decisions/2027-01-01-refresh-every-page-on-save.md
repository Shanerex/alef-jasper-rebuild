tags: [payload, nextjs, caching, rendering]
Any content save in `/admin` marks every public page out of date with `revalidatePath("/", "layout")`; each page rebuilds on its next visit (ALEF-016).
Why: a map from collection to pages can miss one and show staff a stale page. About 30 small pages make the extra rebuilds cheap.
Cost: a production build needs a migrated, seeded database, and a seed or script run outside Next does not refresh a running site.
