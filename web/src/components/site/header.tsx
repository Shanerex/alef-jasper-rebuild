import Link from "next/link";
import { MobileMenu } from "./mobile-menu";
import { COMPANIES, MAIN_LINKS, QUOTE_LINK } from "./links";
import styles from "./header.module.css";

/**
 * The site header (R-3): both logos, the four main links and the "Request a quote" button.
 *
 * Decisions: a white bar, because the logos are shown on white only (design guide); the inline
 * nav is hidden below 64rem by a wrapper (not by `.aj-nav`, so the base stylesheet's phone rule
 * for `.aj-nav` never applies) and the mobile menu takes its place. The bar is sticky on screens
 * at least 30rem tall (R-2), and the quote button is outlined on every page, because each view
 * may hold only one solid button and the hero or the quote band owns it (R-1).
 * Gotcha: there is no "current page" marker, because that needs the path at request time and
 * these pages are static; the menu (client) is the only part that could know it.
 */
export function SiteHeader() {
  return (
    <header className={styles.bar}>
      <div className="aj-container aj-header">
        <Link href="/" className={`aj-brand ${styles.brandLink}`} aria-label="ALEF and Jasper, home">
          <img src="/brand/alef-logo.jpeg" width={290} height={219} alt={COMPANIES.alef} />
          <img src="/brand/jasper-logo.jpeg" width={339} height={350} alt={COMPANIES.jasper} />
        </Link>
        <div className={styles.navWrap}>
          <nav className="aj-nav" aria-label="Main">
            {MAIN_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
            <Link className="aj-button aj-outline" href={QUOTE_LINK.href}>
              {QUOTE_LINK.label}
            </Link>
          </nav>
        </div>
        <div className={styles.menuWrap}>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
