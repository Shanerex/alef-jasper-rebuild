---
status: final
---
# Review: ALEF-017

## QA
Round 4 (after the S-9 and S-11 fixes, run by the lead session, not the qa agent): `npm test` 33 files, 253 tests pass; `npx tsc --noEmit` exit 0; e2e 151 pass.
- AC-13 pass: the first S-11 fix broke the admin's forgot-password form (multipart); fixed, and an e2e test now submits the real `/admin/forgot` page and checks that a reset token is created.

Round 3, by the qa agent:
Ran: `npm test` 31 files, 240 tests pass; `npx tsc --noEmit` exit 0; `npx playwright test` 149 pass (own DB, port 3100 free after). The 5 new or changed test files (27 tests) passed 3 of 3 runs, the last two while e2e was building and running. Own DBs dropped.

- AC-13 pass: users.test only added `await resetQueue.idle()` before its asserts. It still demands exactly one Resend call with the full https link, and none for an unknown address, so it is not weaker. Burst test shows 60 requests with the staff address repeated give exactly one email (15-second limit holds).
- AC-1 pass: 201 only after the transaction commits. pool-timeout test holds all pool connections: answer is 500 `{status:"error"}`, no row, nothing scheduled; after release a submit gives 201. So a visitor never sees success without a saved row.
- AC-4 pass: the lock and count run in the same transaction; a burst of 60 resets does not stop the enquiry being saved (reset-burst).
- AC-6 and AC-7 pass, with one untested path: delivery code is unchanged. Read: if `findByID` or the claim cannot get a connection the row stays `pending` or `failed` and due, so the next sweep retries; if the final write fails the row stays `sending` and is retried after the 15-minute lease. No test drives a send or sweep with an exhausted pool.
- AC-17 pass: build runs inside e2e; the 5-second pool timeout is set in payload.config.ts.
- AC-18 pass: README lines 95 and 96 match the code (one at a time, 50 waiting, dropped and logged "Password reset line is full", 5-second wait, 500 with phone and email fallback shown by the form).
- S-6, S-7 fixes proved: the reset answers before any work; 60 and 70 simultaneous requests answer 200 with one identical body, 19 overflow are logged with no address, and the line recovers. Queue tests cover order, overflow, failure, hang timeout, waiting for sends. S-8 redaction is covered in forgot-password-failure.
- AC-2, AC-3, AC-5, AC-8 to AC-12, AC-14 to AC-16 pass, unaffected (suite and e2e green; AC-14 e2e 404 test ran).

Non-blocking:
- The reset line is per process: 50 junk requests can make a genuine staff reset be dropped; the person can ask again. README says so.
- The enquiry paths have no test for a failed send or sweep on an exhausted pool (AC-7 retry rests on reading).
- A send that succeeds but whose final row write fails is sent again after the lease (accepted duplicate).

## Security
Own test database (dropped after): `npm test` 253 passed. Probes ran on a production build of a scratch copy, heap capped at 300 MB, provider stubbed. Other tests ran at the same time (load 4 to 8), so request rates are approximate; the memory results are too far apart for load to explain.

### Rechecked
- S-9 major: fixed. 100 connections for 30 seconds: about 3,600 requests a second with JSON and 3,500 with multipart, all answered 200, heap 94 to 132 MB during and 53 MB after, all 24 enquiries sent meanwhile saved. With a slower database (5 ms each way) and 80 requests a second in mixed formats for 8 minutes, heap stayed at 67 to 71 MB and all 130 enquiries were saved. For comparison I put the old waiting behaviour back in a second copy: it ran out of memory within seconds in the first test and after 83 seconds in the second.
- S-11 minor: fixed, in both formats. 20 bodies of 50 MB at once, declared or streamed, got the ordinary 200 and memory stayed under 340 MB. 32,768 bytes is processed and 32,769 is not; a 254-character address gets its email and a 255-character one does not, with the same answer. 23 malformed bodies all gave 400, never 500, the slowest in 18 ms.

### Carried over (not re-probed unless stated)
- S-1, S-2, S-3, S-4, S-6, S-7, S-8: fixed in earlier rounds. S-1 re-probed here: staff and unknown addresses got the same status, body and headers in nine JSON and multipart variants.
- S-5 minor: not fixed, by the human's choice.
- S-10 minor: open, before a public host. No limit on resets per visitor, so a flood still drops real staff resets, and a known staff address can use up the email quota that enquiry notices share. The host rate limit is on the ALEF-018 list in `docs/TODO.md`.
- S-12 minor: open, not needed. An abandoned reset job keeps its connections; I found no way for a visitor to cause one.

### New findings
No findings.

### Checked, no finding
- Enquiry route with the shared body reader: valid, honeypot, malformed, missing field and oversized (413) answers are as before, and accented or Chinese text survives being split across chunks.
- Submitted addresses and body text did not appear in the server log.

## Verdict
pass. Blocking items: none. Before any public host: S-10 (minor), on the ALEF-018 list in `docs/TODO.md`.
