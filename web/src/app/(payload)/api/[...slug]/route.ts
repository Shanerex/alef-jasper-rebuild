import config from "@payload-config";
import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from "@payloadcms/next/routes";

/**
 * Payload's REST API under `/api/...`. There is deliberately no GraphQL route
 * file next to this one (R-9); `/api/graphql` falls into this catch-all and
 * answers 404 because no endpoint has that path.
 */
export const GET = REST_GET(config);
export const POST = REST_POST(config);
export const DELETE = REST_DELETE(config);
export const PATCH = REST_PATCH(config);
export const PUT = REST_PUT(config);
export const OPTIONS = REST_OPTIONS(config);
