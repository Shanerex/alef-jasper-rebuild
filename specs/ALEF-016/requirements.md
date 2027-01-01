---
status: final
---
# Requirements: ALEF-016

## Problem
Staff edit content in /admin (ALEF-015), but the public pages still read the old Spring API, so edits never show and the old stack cannot be deleted (ALEF-017). Gulf contractors checking past work, services and offices need the new look; ALEF staff need their edits visible without a developer.

## Requirements
- R-1: The public routes are /, /services, /projects, /projects/[slug], /register, /team, /offices, /about and /contact, plus the 404 page; "every page" means these. All but /contact's form read content through Payload's Local API; none calls Spring except the old enquiry form on /contact.
- R-2: Pages are static; saving in /admin refreshes the affected pages without a rebuild.
- R-3: Header: both logos, links Services, Projects, Our team, Offices, an accessible mobile menu, and a "Request a quote" button to /contact (the old Enquire Now button carried over). The old "Samples" link is gone.
- R-4: Footer: full company names, footer text and phone from site settings, and links to /about and /register, so no route is orphaned (/register is also linked from /projects).
- R-5: Home shows the hero (heading, text, optional image) and the featured projects, in the order staff set.
- R-6: Services page lists services in `order`; projects page lists projects in `order` with sector, location and photo.
- R-7: Project detail shows name, sector, location, summary when present, photo, and each linked register entry's number (padded) and name; owner and contractor are not shown there. An unknown slug gives the 404 page.
- R-8: /register lists all register entries with number (padded with leading zeros), name, owner and contractor (a dash when blank); the list is in the server HTML, and a browser-side search filters on all four.
- R-9: /team shows active members only, in `order`, with office; /offices shows every office with address, phones, email, contact and map link.
- R-10: /about shows company facts, history and the client name list.
- R-11: A photo shows its credit when it has one and no credit line when it has none; a photo marked as a rendering is labelled as a rendering.
- R-12: Media gets the image sizes the layouts need, pages serve those sizes, and photo metadata (GPS) is stripped on upload.
- R-13: Every page, including the 404, is `noindex` (invariant 9, DEC-008).
- R-14: Unknown URLs show a styled 404 page with status 404.
- R-15: New pages use `alef-jasper.css` and CSS modules, no Tailwind; client code only for the mobile menu and register search, and the existing contact form until ALEF-017 (invariant 11).
- R-16: Public pages never query `enquiries` or `users` (invariant 5); reads of staff-only collections are explicit and limited to what the page shows.
- R-17: plan.md sets numeric SEO, performance and accessibility budgets, and the pages meet them (invariant 10).
- R-18: Every page is designed for phones, tablets, desktops and large screens such as a TV used to present to a client; all content and functions are available at every size. From about 1600px wide, content grows past the 1200px design cap, with three larger cards per row and slightly larger text; above 1920px the page scales up in proportion.

## Acceptance criteria
- AC-1: With the Spring `api` container stopped, every route in R-1 returns 200; no file under `web/src/app/(site)` outside the contact form imports `lib/api`.
- AC-2: After an /admin edit (service title, project, office, homepage hero, or a team member set inactive), the next page load shows it with no rebuild or restart.
- AC-3: /register shows every seeded entry; entry number 7 reads "007" (A-3); an empty owner or contractor shows a dash.
- AC-4: Typing a fragment of a number, name, owner or contractor in the register search narrows the rows to matches; clearing restores all; no match shows a "no results" message.
- AC-5: With JavaScript disabled, /register still lists every entry with all four columns.
- AC-6: At 375px width the menu opens and closes by touch and keyboard, Esc closes it, and focus stays visible and inside the open menu.
- AC-7: A photo with a credit shows the exact credit text next to it; a photo without one shows no credit line and no placeholder text.
- AC-8: A photo marked as a rendering shows the label "Rendering" wherever it appears; an unmarked photo does not.
- AC-9: Every route in R-1, and an unknown URL, has `<meta name="robots" content="noindex...">` in its served HTML.
- AC-10: A JPEG with a GPS tag, uploaded in /admin, has no GPS tag in the stored file or in any generated size.
- AC-11: An upload produces the sizes named in plan.md, and image tags on the pages point to a sized file, not the original.
- AC-12: An unknown URL returns status 404 and shows the header, footer and a link back home.
- AC-13: Every page has exactly one h1, every image has non-empty alt text, and every interactive element is reachable and visible by keyboard.
- AC-14: plan.md lists a numeric budget for each of SEO, performance and accessibility; a recorded measurement of every page is within them.
- AC-15: `"use client"` appears only in the mobile menu, register search and the existing contact form files; no other new file uses Tailwind classes or shadcn imports.
- AC-16: No file under the public routes references the `enquiries` or `users` collection.
- AC-17: The header shows both logos and exactly Services, Projects, Our team, Offices and the button, with no "Samples" link; the footer shows both full company names.
- AC-18: From /, every route in R-1 is reachable by following links in the header, footer or /projects; the "Request a quote" button on every page leads to /contact.
- AC-19: /contact still shows the old enquiry form and it submits as before.
- AC-20: `npm test`, `npx tsc --noEmit` and `npm run build` pass against a migrated, seeded database.
- AC-21: At 320, 375, 768, 1024, 1440, 1920 and 3840px wide, and on a phone in landscape (844x390), every page in R-1 has no sideways page scrolling and no clipped or overlapping text, images or controls; header menu, buttons and form fields are at least 44px tall on phone and tablet widths; /register shows all four fields of an entry on a phone without sideways scrolling; at 1920 and 3840px the content area fills at least 80% of the width, cards stay three per row and body text is larger than at 1440px.

## Assumptions in force
- A-1: Public pages read staff-only collections with the Local API, naming each collection (R-16).
- A-2: A homepage without a hero image renders the hero copy alone; empty optional fields are left out, not shown blank.
- A-3: Register numbers are padded to 3 digits (the largest is 144).
- A-4: The carried-over button takes the label "Request a quote" and the new style (DESIGN_SYSTEM.md); the human may overrule the label at the gate.
- A-5: The widths, the 44px minimum, the register-on-a-phone rule and the 80% figure in AC-21 are our concrete reading of the human's requests; the large-screen layout itself (R-18) is the human's choice.

## Out of scope
- The new quote form, enquiries collection, emails and removing Spring, Redis, Qdrant, Ollama (ALEF-017); deploy, blob storage, indexing, launch approval, settling uncredited photos and clearing third-party names (ALEF-018); new CMS fields or page types.
