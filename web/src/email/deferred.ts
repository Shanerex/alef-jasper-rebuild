import { AsyncLocalStorage } from "node:async_hooks";
import type { EmailAdapter } from "payload";

/** How a deferred send is run after the response, and what to do when it fails or times out. */
export type DeferredMail = {
  /** Runs `work` once the response is on its way (Next's `after`, or a plain background call outside a request). */
  schedule: (work: () => Promise<void>) => void;
  /** Called with the reason when the send fails. It must not log the message body. */
  onError: (error: unknown) => void;
};

/** One flag per request: set only around the password-reset operation, so enquiry sends never see it. */
const store = new AsyncLocalStorage<DeferredMail>();

/** A send that takes longer than this counts as failed, so a hung provider never holds a function open. */
export const DEFERRED_TIMEOUT_MS = 10_000;

/**
 * Runs `operation` with every email it sends deferred until after the response, and with a send
 * failure reported to `mail.onError` instead of thrown. Used only by the password-reset endpoint
 * (S-1, S-2): Payload sends the reset email inside the request and turns a provider refusal into
 * an error answer, which tells an anonymous caller which addresses are staff, and a slow send
 * makes a staff address answer slower. Gotcha: enquiry emails run outside this scope, so their
 * failures still throw, are recorded on the row and are retried (R-11).
 */
export function withDeferredMail<T>(mail: DeferredMail, operation: () => Promise<T>): Promise<T> {
  return store.run(mail, operation);
}

/**
 * Wraps an email adapter so `sendEmail` obeys `withDeferredMail`: inside its scope the message is
 * scheduled and the call returns at once; outside it, the call is the inner adapter's own, errors
 * included. Name and default sender are copied, so the log adapter still reports itself as `log`.
 */
export function deferrable(adapter: EmailAdapter): EmailAdapter {
  return (args) => {
    const inner = adapter(args);
    return {
      ...inner,
      sendEmail: async (message) => {
        const mail = store.getStore();
        if (!mail) return inner.sendEmail(message);
        mail.schedule(async () => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Sending took longer than ${DEFERRED_TIMEOUT_MS / 1000} seconds.`)), DEFERRED_TIMEOUT_MS);
          });
          try {
            await Promise.race([inner.sendEmail(message), timeout]);
          } catch (error) {
            mail.onError(error);
          } finally {
            clearTimeout(timer);
          }
        });
        return { deferred: true };
      },
    };
  };
}
