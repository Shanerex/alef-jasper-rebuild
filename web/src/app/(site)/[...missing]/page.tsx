import { notFound } from "next/navigation";

/**
 * Catch-all for every address no other page owns: it only calls `notFound()`, so Next answers
 * with status 404 and renders `(site)/not-found.tsx` inside the site layout, with header and
 * footer (R-14, AC-12). Why a route and not a root `not-found`: the site and `/admin` are two
 * root layouts, which rules out a plain root `not-found`, and `global-not-found` is still
 * experimental in Next 16. Gotcha: this route renders per request, not at build time.
 */
export default function MissingPage(): never {
  notFound();
}
