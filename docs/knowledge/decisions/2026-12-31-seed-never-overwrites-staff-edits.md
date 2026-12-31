tags: [payload, seed, content]
`npm run seed` loads content only when every content collection is empty and no global has been saved; otherwise it skips all content (ALEF-015).
Why: staff own the content after the first load, so a repeat run must never undo their edits. It never resets a password either.
To reload, a person runs `npx payload migrate:fresh` (wipes everything, asks for confirmation), then `npm run seed`.
