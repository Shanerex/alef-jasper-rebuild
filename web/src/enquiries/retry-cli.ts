import { pathToFileURL } from "node:url";
import { getPayload } from "payload";

/**
 * `npm run email:retry`: runs one retry sweep from the command line, for local work and for a
 * host with no scheduler. Prints the counts and exits 0, or prints the error and exits 1.
 * Gotcha: with no `RESEND_API_KEY` the emails are only logged, so rows become `logged`.
 */
export async function main(): Promise<void> {
  const { default: config } = await import("../payload.config");
  const payload = await getPayload({ config });
  try {
    const { sweep } = await import("./deliver");
    console.log(JSON.stringify(await sweep(payload)));
  } finally {
    await payload.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    () => process.exit(0),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
