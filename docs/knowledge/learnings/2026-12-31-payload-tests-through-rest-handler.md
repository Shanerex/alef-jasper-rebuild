tags: [payload, testing, access]
Payload's Local API skips access rules by default, so a test using it passes even when a collection is wide open.
Send test requests through `handleEndpoints({ config, request })` from `payload`; see `web/tests/`.
