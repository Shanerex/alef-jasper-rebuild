tags: [infra, deploy]
PITFALL-002: "Free" deploy tiers shift; verify before relying (2026-06-18)
- What happened: Fly.io removed its free tier (now a 2-hour trial); Railway has no permanent free tier ($5/mo); Vercel Hobby bans commercial use.
- Takeaway: Cloudflare Pages (free, commercial OK, unlimited bandwidth) and Render free (with cold starts) are the genuinely-free rungs. Re-check at deploy time.
