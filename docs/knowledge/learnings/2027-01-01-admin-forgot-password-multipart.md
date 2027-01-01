tags: [payload, auth, testing]
Payload's `/admin/forgot` form posts multipart with a `_payload` field, not JSON. A custom forgot-password endpoint that reads only JSON breaks the admin page while API tests stay green.
Test it through the real admin page (`web/e2e/forgot-password.spec.ts`).
