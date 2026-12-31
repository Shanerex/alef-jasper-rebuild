import config from "@payload-config";
import "@payloadcms/next/css";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import type { ServerFunctionClient } from "payload";
import type { ReactNode } from "react";
import { importMap } from "./admin/importMap.js";

type Props = { children: ReactNode };

/**
 * Server function relay Payload's admin UI calls for form state, list queries
 * and similar. Copied from the supported Next integration; it must be a
 * server action defined next to the layout so the admin client can call it.
 */
const serverFunction: ServerFunctionClient = async function (args) {
  "use server";
  return handleServerFunctions({ ...args, config, importMap });
};

/**
 * Root layout of the `(payload)` route group. It renders its own `<html>`, so
 * the admin shares nothing with the public site's layout in `(site)`.
 */
export default function PayloadLayout({ children }: Props) {
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      {children}
    </RootLayout>
  );
}
