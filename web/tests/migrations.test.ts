import { register } from "tsx/esm/api";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrations } from "@/migrations";
import { payloadInstance } from "./payload-helpers";

describe("migrations", () => {
  // Same reason as in global-setup.ts: let Node read the generated .ts migration files.
  beforeAll(() => {
    register();
  });
  afterAll(async () => (await payloadInstance()).destroy());

  it("a second migrate applies nothing and no migration is pending", async () => {
    const payload = await payloadInstance();
    const count = async () => {
      const result = await payload.db.drizzle.execute("select name from payload_migrations order by name" as any);
      return result.rows.map((r: any) => r.name as string);
    };
    const before = await count();
    await payload.db.migrate();
    const after = await count();
    expect(after).toEqual(before);
    expect(after).toEqual(migrations.map((m) => m.name).sort());
  });
});
