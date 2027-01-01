import Link from "next/link";
import type { SiteChrome } from "@/lib/cms";
import { COMPANIES, FOOTER_LINKS, MAIN_LINKS } from "./links";
import styles from "./footer.module.css";

/**
 * The site footer (R-4): both full company names, the footer text and phone from site
 * settings, and links that include /about and /register, so no page is left without a link.
 *
 * Decisions: a dark panel (`aj-dark`), as the design guide requires for every dark area; the
 * phone is a `tel:` link with the spaces removed so a phone can dial it; the text and phone are
 * left out, not shown blank, when staff have not set them (A-2).
 */
export function SiteFooter({ chrome }: { chrome: SiteChrome }) {
  const dial = chrome.phone?.replace(/[^\d+]/g, "");
  return (
    <footer className="aj-dark">
      <div className="aj-container aj-section">
        <div className={styles.grid}>
          <div>
            <p className="aj-label">Our companies</p>
            <div className={styles.names}>
              <p>{COMPANIES.alef}</p>
              <p>{COMPANIES.jasper}</p>
            </div>
            {chrome.footerText ? <p style={{ marginBlockStart: "1rem" }}>{chrome.footerText}</p> : null}
          </div>
          <nav aria-label="Footer">
            <p className="aj-label">Explore</p>
            <div className={styles.links}>
              {[...MAIN_LINKS, ...FOOTER_LINKS].map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
          {chrome.phone ? (
            <div>
              <p className="aj-label">Call us</p>
              <a className={styles.phone} href={`tel:${dial}`}>
                {chrome.phone}
              </a>
            </div>
          ) : null}
        </div>
        <p className={`aj-caption ${styles.small}`}>
          &copy; {new Date().getFullYear()} {COMPANIES.alef} and {COMPANIES.jasper}
        </p>
      </div>
    </footer>
  );
}
