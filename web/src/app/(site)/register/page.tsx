import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { RegisterSearch } from "@/components/site/register-search";
import { getRegister } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Project register",
  description: "The full register of ALEF and Jasper jobs, with owner and contractor where known. Search by number, name, owner or contractor.",
};

/**
 * Project register page (R-8): every register entry with its number (padded to three digits),
 * name, owner and contractor, and a search box. Reads `register-entries` through `getRegister`.
 * The rows reach the browser as part of the page's HTML, so the list works without JavaScript.
 */
export default async function RegisterPage() {
  const rows = await getRegister();
  return (
    <>
      <PageIntro label="Our work" title="Project register" lead="Every job on our register, numbered. A dash means the party is not confirmed." />
      <section className="aj-container aj-section" aria-label="Register">
        <RegisterSearch rows={rows} />
      </section>
    </>
  );
}
