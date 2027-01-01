tags: [payload, media, privacy, sharp]
Uploads are re-encoded by our own `beforeOperation` hook (`web/src/cms/media-clean.ts`), which drops GPS and other metadata before Payload stores the file (ALEF-016).
Why: Payload's `resizeOptions` is skipped when `/admin` sends crop data, even for a focal-point edit, so GPS would survive.
"Paste URL" uploads are off because they skip the hook. `npm run media:refresh` cleans files stored before the change.
