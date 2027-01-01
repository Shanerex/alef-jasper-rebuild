tags: [payload, migrations, local-setup, testing]
Unit and e2e tests migrate their own databases, so they pass while the development database still lacks a new table. ALEF-017 was fully green with no `enquiries` table in `alef_cms`.
Run `npm run migrate` in `web/` after building or pulling a migration, before trying the feature by hand.
