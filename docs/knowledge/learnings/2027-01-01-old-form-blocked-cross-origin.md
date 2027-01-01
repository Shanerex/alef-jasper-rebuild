tags: [spring, cors, enquiries, nextjs]
Spring allows cross-origin calls only on `/api/admin/**`, so by its code a browser cannot post the old enquiry form from :3000 to :8080.
ALEF-016 posts through a Next rewrite, `/legacy-api/leads`. It trusts the visitor's `X-Forwarded-For` and forwards staff cookies: local use only, never deploy it.
