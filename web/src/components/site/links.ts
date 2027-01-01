/** The four main links, in the order the header, the mobile menu and the footer show them (R-3). */
export const MAIN_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/projects", label: "Projects" },
  { href: "/team", label: "Our team" },
  { href: "/offices", label: "Offices" },
] as const;

/** The "Request a quote" button: the old Enquire Now button carried over (A-4), to /contact until ALEF-017. */
export const QUOTE_LINK = { href: "/contact", label: "Request a quote" } as const;

/** Extra footer links, so /about and /register are never orphaned (R-4). */
export const FOOTER_LINKS = [
  { href: "/about", label: "About us" },
  { href: "/register", label: "Project register" },
  { href: "/contact", label: "Contact" },
] as const;

/** Full company names, for the footer (R-4) and the logo alt text. */
export const COMPANIES = {
  alef: "ALEF Architectural & Cadding Services",
  jasper: "Jasper International Engineering Consultants",
} as const;
