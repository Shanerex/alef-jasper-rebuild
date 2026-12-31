# architecture.md

> Design decisions and constraints for the whole system. Human-approval only to change; the rx guard blocks agent writes. Propose changes in `specs/<id>/plan.md`.

## System overview

A marketing site for ALEF (Dubai) and Jasper (India). Gulf contractors look at the services, projects, team and offices, then request a quote. ALEF staff edit all content and read enquiries in the same app.

One Next.js app with Payload CMS inside it, and one Postgres database. There is one GCC-facing site; India appears as delivery capacity.

What it is NOT: an e-commerce site, a client portal, a CAD viewer or a quoting engine. It has no AI features and takes no files from visitors.

## Components

- **web**: Next.js (App Router). `src/app/(site)/` holds public pages; `src/app/(payload)/` holds the admin and Payload's API. Each group has its own root layout.
- **postgres**: all content, staff users and enquiries. Neon when deployed, Docker locally.
- **media storage**: Vercel Blob when deployed, local disk in development.
- **email**: Resend. Enquiry notices, visitor confirmations, staff password resets.

## Constraints (do not violate)

1. One deployable app and one database. A new service needs a decision entry.
2. Local development needs only Docker and Node, no external accounts. Without a Resend key, emails are logged.
3. Public pages are static and read through Payload's Local API. Content hooks revalidate the pages they affect.
4. Enquiries are saved before any email is sent. An email failure never fails the visitor's request.
5. `enquiries` and `users` are staff-only. GraphQL is off.
6. The demo fits free tiers. Vercel Hobby is non-commercial, so ALEF adopting the site means moving to a paid plan.
7. The repo is public. The company book, its photos and the seed content live in the ignored `docs/content/`.
8. The site is `noindex` until launch is approved. DEC-008 cleared project names for local demo only: a human confirms before the first public deploy.

## Production-readiness bar (risk-based, not uniform)

- Heavy tests on the enquiry flow (validation, honeypot, rate limit, save before email, failure and retry) and on access control.
- The first staff user is seeded from env before a deploy is reachable, because Payload lets anyone create the first user.
- Login lockout on. Secrets in env, not the repo.
- Rate limit: 5 enquiries per hour per visitor, counted in Postgres by a keyed hash of the IP. Raw IPs are not stored.
- SEO, performance and accessibility budgets are correctness.

## Data model

```
register-entries { number (unique), name, owner?, contractor? }            // all 144 jobs; blank party shows a dash
projects         { slug, name, sector, location, photo, summary?, order, registerEntries[] }  // 20 featured profiles
team             { name, title, office, department?, photo, order, active }
offices          { name, company, role, address, phones[], email?, contact?, mapUrl, order }
services         { title, description, order }
media            { file, alt, credit?, isRendering }
enquiries        { name, company, email, phone, project, scope, submissionDate, message, status, emailStatus, ipHash }
users            { email, password hash }                                  // staff, single role
globals:
  homepage       { heroHeading, heroText, heroImage?, featuredProjects[] }
  company        { facts[], history }
  clients        { names[] }
  site settings  { recipients[], phone, footerText }
```

`projects` and `register-entries` are separate because one profile can cover several entries.

## Transition

`api/`, Redis, Qdrant and Ollama are the retired stack. They keep serving the old pages until ALEF-016 replaces those pages and ALEF-017 replaces the enquiry form and deletes them. Order: ALEF-015 CMS foundation, ALEF-016 public site, ALEF-017 enquiries and removal, ALEF-018 demo deploy.

Until ALEF-017, the Postgres server holds two databases: `alef` (Spring) and `alef_cms` (Payload). ALEF-017 drops `alef`.

## Open questions

- Photo permissions and clearance to name projects and clients publicly.
- Enquiry inbox and DNS access for `alef-jasper.com`.
