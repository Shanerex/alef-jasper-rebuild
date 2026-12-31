import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { buildConfig } from "payload";
import sharp from "sharp";
import { Media } from "./cms/collections/media";
import { Offices } from "./cms/collections/offices";
import { Projects } from "./cms/collections/projects";
import { RegisterEntries } from "./cms/collections/register-entries";
import { Services } from "./cms/collections/services";
import { Team } from "./cms/collections/team";
import { Users } from "./cms/collections/users";
import { Clients } from "./cms/globals/clients";
import { Company } from "./cms/globals/company";
import { Homepage } from "./cms/globals/homepage";
import { SiteSettings } from "./cms/globals/site-settings";

// import.meta.dirname is not set when Next bundles this file, so derive it from the URL.
const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Reads a required environment variable and fails loudly when it is absent.
 * A missing secret or database URL must stop the app at start-up: Payload
 * would otherwise sign sessions with an empty secret or fail on first query.
 * Docker builds pass placeholder values because nothing connects at build time.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
}

/**
 * The one Payload config. Decisions encoded here: GraphQL is off (R-9, the
 * route files are absent too); the database adapter never pushes schema
 * (`push: false`, invariant 7), so every change ships as a committed
 * migration in `src/migrations/`; there is no rich text editor; the admin
 * import map lives under `src/app/(payload)/admin/`.
 */
export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
  },
  collections: [Users, RegisterEntries, Projects, Team, Offices, Services, Media],
  globals: [Homepage, Company, Clients, SiteSettings],
  graphQL: { disable: true },
  secret: required("PAYLOAD_SECRET"),
  db: postgresAdapter({
    pool: { connectionString: required("DATABASE_URL") },
    push: false,
    migrationDir: path.resolve(dirname, "migrations"),
  }),
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  sharp,
});
