import config from "@payload-config";
import { NotFoundPage } from "@payloadcms/next/views";
import type { Metadata } from "next";
import { importMap } from "../importMap.js";

type Args = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] }>;
};

/** Title for the admin's own "not found" screen. */
export const generateMetadata = (): Promise<Metadata> => Promise.resolve({ title: "Not found" });

/** Admin-styled 404 for unknown `/admin/...` paths. */
export default function NotFound({ params, searchParams }: Args) {
  return NotFoundPage({ config, importMap, params, searchParams });
}
