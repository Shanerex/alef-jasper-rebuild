tags: [enquiries, email, payload, retry]
Each enquiry row holds the state of its two emails, and one sweep sends whatever is due: on each new enquiry, from `GET /api/enquiry-emails/retry`, and by `npm run email:retry` (ALEF-017).
Why: Payload's jobs queue adds tables, still needs an outside call on a serverless host, and the state would be copied to the row for staff anyway. Chosen by the human.
Accepted limit: if the process dies after the provider accepts an email but before the row says so, that email goes twice. A duplicate beats a lost notice.
