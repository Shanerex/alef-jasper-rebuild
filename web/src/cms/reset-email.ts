/**
 * Builds the body of the staff password-reset email with a full link (R-13). Payload builds its
 * own link from `serverURL`, which this project leaves unset until ALEF-018, so the default link
 * would have no host. Here the host comes from `SITE_URL` (default `http://localhost:3000` for
 * local work). The token goes in the path only, and the email holds no other personal data.
 * Gotcha: a trailing slash on `SITE_URL` is tolerated; the admin path `/admin/reset/` is Payload's default.
 */
export function resetPasswordHTML(args?: { token?: string }, env: Record<string, string | undefined> = process.env): string {
  const base = (env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const link = `${base}/admin/reset/${encodeURIComponent(args?.token ?? "")}`;
  return `<p>You asked to reset your ALEF website staff password. Open this link to choose a new one:</p>
<p><a href="${link}">${link}</a></p>
<p>If you did not ask for this, you can ignore this email and your password stays the same.</p>`;
}
