import config from "@payload-config";
import { after } from "next/server";
import { getPayload } from "payload";
import { handleSubmission } from "@/enquiries/handle-submission";

/**
 * `POST /contact/submit`: where the quote form posts (R-1). It is not under `/api/`, which is
 * Payload's own REST route. All the logic is in `handleSubmission` so it can be tested without
 * a running Next server; this file only supplies the Payload instance and `after`, which runs
 * the emails once the response is sent (best effort; the saved row and the sweep cover a miss).
 * Gotcha: a route file may export only HTTP methods and route options, so nothing else lives here.
 */
export async function POST(request: Request): Promise<Response> {
  return handleSubmission(request, { payload: await getPayload({ config }), schedule: (work) => after(work) });
}
