# Roadmap

The order of the rx specs that turn this repo into the ALEF / Jasper marketing site, and what, why and how for
each. It ends at the demo deploy (ALEF-018).

Live progress is in each `specs/<id>/state.md` (or `/rx:status --all`). If this file disagrees with
[architecture.md](knowledge/architecture.md) or an approved spec, those win.

## Order

| Order | Id | Feature | Depends on | Lane | Status |
|---|---|---|---|---|---|
| 1 | [ALEF-015](#alef-015-cms-foundation) | CMS foundation | - | full | done |
| 2 | [ALEF-016](#alef-016-public-site) | Public site | 015 | full | done |
| 3 | [ALEF-017](#alef-017-enquiries-and-removal-of-the-old-stack) | Enquiries, and removal of the old stack | 016 | full | done |
| 4 | [Optional](#optional-before-the-demo) | Any of ALEF-008, ALEF-013, ALEF-014 | see that section | mixed | undecided |
| 5 | [ALEF-018](#alef-018-demo-deploy) | Demo deploy | 017, plus any optional spec taken | full | not started |

```mermaid
graph LR
  A015[015 CMS foundation] --> A016[016 public site]
  A016 --> A017[017 enquiries and removal]
  A017 --> A018[018 demo deploy]
  A017 -.-> A008[008 English and Arabic, optional]
  A016 -.-> A013[013 motion, optional]
  A016 -.-> A014[014 theme toggle, optional]
  A008 -.-> A018
  A013 -.-> A018
  A014 -.-> A018
```

## Starting a spec

1. Check that its dependencies are merged to `main`.
2. Run `/rx:feature ALEF-NNN` (add `--quick` for the quick lane). It creates the branch and the spec folder.
3. Answer the intake from the spec's section here: **Why** and **Done when**. Settle **Needs first** as early as
   possible.
4. Check `docs/TODO.md` for leftovers that belong to this spec, then run `/rx:next` until done.
5. In the same PR, update the Status column above.

## ALEF-015 CMS foundation

Done, merged 2026-12-31. [Requirements](../specs/ALEF-015/requirements.md),
[plan](../specs/ALEF-015/plan.md), [review](../specs/ALEF-015/review.md).

- **What:** Payload CMS inside `web/`, with the admin at `/admin`, all content collections and globals, one staff
  role, committed migrations, and a seed that loads the company book content.
- **Why:** staff could not edit content without a developer, and the later specs need a content base to read from.
- **How:** Payload has its own database, `alef_cms`, next to the old one. Content files stay out of the repo. The old
  admin was removed and the old public pages were left alone.

## ALEF-016 Public site

Done 2027-01-01. [Requirements](../specs/ALEF-016/requirements.md), [plan](../specs/ALEF-016/plan.md),
[review](../specs/ALEF-016/review.md).

- **What:** the new look on every page: header with a mobile menu, footer, home, services, projects and project
  detail, a searchable register of all 144 jobs, team, and offices. All of it is read from Payload.
- **Why:** staff can now edit content in `/admin`, but visitors do not see it. The public pages still read the old
  Spring API.
- **How:**
  - Server components read through Payload's Local API. Pages are static, and content hooks refresh the pages an edit
    affects.
  - Styling is `web/src/styles/alef-jasper.css` plus CSS modules. Tailwind and shadcn are gone, and the old enquiry
    form is restyled to match.
  - Client code is limited to the mobile menu and the register search.
  - Media gets image sizes, and photo metadata such as GPS is stripped on upload (015 review, S-2).
  - Register numbers are shown with their leading zeros. Unknown URLs get a styled 404 page.
- **Done when:**
  - No public page calls Spring, except the old enquiry form.
  - An edit in `/admin` shows on the site without a rebuild.
  - Credited photos show their credit, and renderings are labelled as renderings.
  - Every page is `noindex`.
  - The plan sets SEO, performance and accessibility budgets, and the pages meet them.
- **Needs first:** nothing open. Design rules are in [DESIGN_SYSTEM.md](knowledge/DESIGN_SYSTEM.md).
- **If it grows:** when the plan passes 100 lines or 40 tasks, move projects and the register search to a spec of
  their own before G2.

## ALEF-017 Enquiries, and removal of the old stack

Done 2027-01-01. [Requirements](../specs/ALEF-017/requirements.md), [plan](../specs/ALEF-017/plan.md),
[review](../specs/ALEF-017/review.md).

- **What:** a "Request a quote" form, an `enquiries` collection that only staff can read, a notice email to ALEF, a
  confirmation to the visitor, and password-reset email for staff. Then the old stack is deleted: `api/`, the worker,
  Redis, Qdrant, Ollama and the `alef` database.
- **Why:** getting enquiries is the purpose of the site, and none may be lost. The old form is also the last thing
  that needs Spring, so the old stack can only go once it is replaced.
- **How:**
  - For each enquiry: validate, check the honeypot and the rate limit (5 an hour per visitor, counted in Postgres by a
    keyed hash of the IP), save, and only then email through Resend.
  - A failed email is recorded and retried. The plan decides what triggers a retry, because it must also work on the
    ALEF-018 host.
  - Removal comes last, after the new form passes its tests.
  - Clean-up in the same spec: the outdated parts of `README.md` and lines in `docs/TODO.md` about the old stack.
    (ALEF-016 already removed the Tailwind and shadcn code and the `web` container, which settles the compose fallback
    secret and open port, 015 review S-5.)
  - Remove the `/legacy-api/leads` rewrite, and take the visitor's address from a trusted hop (016 review, S-1).
- **Done when:**
  - Tests cover validation, honeypot, rate limit, save before email, email failure and retry, and staff-only access.
  - The confirmation email never repeats what the visitor typed.
  - The whole app runs locally with only Docker Postgres and Node.
- **Needs first:** the inbox that receives enquiries. Local work can start without it, because emails are logged when
  there is no Resend key.
- **If it grows:** split the removal into a spec of its own before G2.

## ALEF-018 Demo deploy

- **What:** the site running on free tiers: Vercel, Neon (Postgres), Vercel Blob (media) and Resend (email), behind one
  shared password.
- **Why:** ALEF can only judge the site, and decide whether to adopt it, if they can open it and use `/admin`.
- **How:**
  - Add the Blob storage adapter and run the committed migrations against Neon.
  - Seed the first staff user before the site can be reached, because Payload lets anyone create the first user (015
    review, S-6).
  - Set `serverURL`, `csrf` and secure cookies (S-4), require 12-character passwords (S-1), and go through the
    dependency audit (S-8).
  - Decide how to limit the 404 pages saved for unknown project addresses (016 review, S-5).
  - Put a simple password page in front of the public site, built in the app with the password in an env var. Vercel's
    own password protection is not on the free plan. The gate must also cover photos and other direct URLs, limit
    password guesses, and be easy to switch off at launch. `/admin` keeps its own login.
  - Use the free `vercel.app` address, so ALEF's current site and email are not touched.
  - Tag the release.
- **Done when:** without a password a visitor sees only the password page and the `/admin` login, staff can log in and
  edit, a test enquiry is saved and emailed, uploads survive a redeploy, and nothing can be indexed.
- **Needs first:**
  - A person confirms that the shared password is enough to show project and client names to the people who get it.
    DEC-008 cleared the names for local use only.
  - Every third-party photo without a credit gets one or is replaced. `npm run content:check` lists the photos with no
    credit.
  - DNS access, if email is to be sent from `alef-jasper.com`.

## Optional before the demo

Decide after ALEF-017 is accepted. None of these blocks ALEF-018. Each one reuses its legacy number, for example
`/rx:feature ALEF-013`, with the legacy folder as intake input. If several are taken, this is the suggested order.

### ALEF-008 English and Arabic

Full lane, after 016 and 017. Legacy: [requirements](../specs/008-bilingual-en-ar/requirements.md).

- **What:** an Arabic version of the site with right-to-left layout, and a language switch.
- **Why:** the buyers are in the Gulf, and most competitor sites are English-only.
- **How:** Payload localization, with a migration. It goes first because it touches URLs, every layout and the content
  schema.
- **Needs first:** someone to translate and check the Arabic, and a human-approved change to `architecture.md`.

### ALEF-013 Motion

Quick lane, after 016. Legacy: [handoff](../specs/013-motion-transitions/handoffs/1-business-to-pm.md).

- **What:** restrained section reveals and hover polish. No parallax, no page-transition effects.
- **Why:** the site feels finished. This is polish, so it gives way to anything that affects enquiries.
- **How:** CSS first and no new library. It respects `prefers-reduced-motion` and does not worsen Core Web Vitals.

### ALEF-014 Theme toggle

Full lane, after 016. Legacy: [handoff](../specs/014-theme-toggle/handoffs/1-business-to-pm.md).

- **What:** a switch between light and dark that remembers the visitor's choice.
- **Why:** visitor preference and reading comfort.
- **How:** the legacy spec added a light theme to a dark site. The new design is already light, so this spec designs a
  dark one. The palette is mocked up in Claude Design / Artifacts and approved before the plan starts. The stylesheet's
  existing `aj-dark` panel colours are the starting point.
- **Needs first:** the approved palette, then human PRs to add it to `DESIGN_SYSTEM.md` and to change invariant 11 in
  `CLAUDE.md`, which does not allow client code for a toggle. Also a rule for the logos, which may only sit on white.

## Later, not scheduled

- **ALEF-009 WhatsApp link** (quick lane): a chat link using a number stored in site settings. Link only, no WhatsApp
  API. Gulf buyers use WhatsApp a lot. Legacy: [requirements](../specs/009-whatsapp-handoff/requirements.md).
- **ALEF-007 Savings calculator**: compares the cost of an in-house team with outsourcing. It runs in the browser, so
  invariant 11 must change first, and ALEF must supply the cost assumptions. Legacy:
  [requirements](../specs/007-savings-calculator/requirements.md).
- **ALEF-008** moves here if it is not taken before the demo.

## Dropped or replaced

| Legacy spec | Outcome |
|---|---|
| 001 AI concierge, 002 turnaround estimator, 010 drawing-aware RFQ | Dropped: the site has no AI, no quoting and no visitor uploads |
| 004 sample explorer | Dropped: not selected for the new site |
| 006 client portal | Dropped: out of scope |
| 003 portfolio, 005 trust layer, 011 marketing pages | Shipped on the old stack; ALEF-016 and ALEF-017 replace them |
| 012 admin | Shipped on the old stack; replaced by ALEF-015 |

## After the demo

No spec yet. If ALEF adopts the site, a launch spec gets the next free number. It would cover a paid Vercel plan (Hobby
is for non-commercial use), written clearance for names and photos, removing the password page, lifting `noindex`, and
moving `alef-jasper.com` to the new site.

The domain can be kept. Only the website records change; the nameservers and mail records stay where they are, because
ALEF's mailboxes use the same domain. Old page addresses redirect to the new ones. Before the switch, find out who can
log in to the DNS host, and do not cancel the old hosting until it is clear that email does not depend on it.
