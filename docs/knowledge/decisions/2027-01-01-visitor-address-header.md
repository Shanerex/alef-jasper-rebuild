tags: [enquiries, rate-limit, security, privacy]
The enquiry limit (5 an hour) reads the visitor address only from the header named in `CLIENT_IP_HEADER`, and stores a keyed hash, never the address (ALEF-017).
Why: Next keeps an `x-forwarded-for` the visitor sent, so trusting it by default lets anyone dodge the limit.
Gotcha: unset, all visitors share one limit. Set it on every public host and test a spoofed value there (ALEF-018).
