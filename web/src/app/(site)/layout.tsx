import type { Metadata } from "next";
import { Inter, Libre_Baskerville } from "next/font/google";
import "@/styles/alef-jasper.css";
import "@/styles/site.css";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { getSiteChrome } from "@/lib/cms";

// Libre Baskerville is preloaded (every page's headings use it). Inter is not: Windows visitors
// have Segoe UI, which the stylesheet lists first, so they never need it.
const display = Libre_Baskerville({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-display" });
const sans = Inter({ subsets: ["latin"], weight: ["400", "600", "700"], display: "swap", preload: false, variable: "--font-sans" });

/**
 * Site-wide metadata. Nothing on the site is indexable until launch is approved (invariant 9,
 * DEC-008), so `robots` says noindex; `next.config.ts` also sends an `X-Robots-Tag` header on
 * every path, which covers photo files. Pages set their own title and description.
 */
export const metadata: Metadata = {
  title: { default: "ALEF and Jasper", template: "%s | ALEF and Jasper" },
  description: "Rebar detailing and engineering drawings for Gulf contractors, by ALEF in Dubai and Jasper in India.",
  robots: { index: false, follow: false },
};

/**
 * Root layout of the public site: header, page, footer, and the two font variables.
 * Decisions: this is the root layout of its own route group, so `/admin` (another root layout)
 * shares nothing with it; the `aj` class on the body scopes `alef-jasper.css` (design guide);
 * it reads site settings once, for the footer, so the page files need not.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const chrome = await getSiteChrome();
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="aj">
        <a className="aj-skip" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter chrome={chrome} />
      </body>
    </html>
  );
}
