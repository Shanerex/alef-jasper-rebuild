import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/page-intro";

export const metadata: Metadata = {
  title: "Page not found",
  description: "That page does not exist. Go back to the ALEF and Jasper home page.",
};

/**
 * The 404 page (R-14): a plain message, a link home, and links to the two pages visitors most
 * often want. It renders inside the site layout, so the header, the footer and the noindex
 * metadata come with it.
 */
export default function NotFound() {
  return (
    <>
      <PageIntro label="Error 404" title="Page not found" lead="That address does not lead to a page. It may have moved, or the link may be wrong." />
      <section className="aj-container aj-section">
        <div className="aj-actions">
          <Link className="aj-button" href="/">
            Back to the home page
          </Link>
          <Link className="aj-button aj-outline" href="/projects">
            See our projects
          </Link>
        </div>
      </section>
    </>
  );
}
