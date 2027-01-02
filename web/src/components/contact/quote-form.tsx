"use client";

import { type FormEvent, useRef, useState } from "react";
import { LIMITS } from "@/enquiries/limits";
import styles from "./quote-form.module.css";

type Status = "idle" | "submitting" | "success" | "error";
type ErrorKind = "validation" | "rate_limit" | "server";
type Field = "name" | "email" | "message" | "phone" | "company" | "projectType";
type FieldErrors = Partial<Record<Field, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = "+971 4 2513840";

/** Top-of-form message by kind of failure; the phone and email give a way through when the site cannot. */
const BANNERS: Record<ErrorKind, string> = {
  validation: "Please check the highlighted fields and try again.",
  rate_limit: `You have sent a few enquiries already. Please wait a little while before sending another, or call us on ${PHONE}.`,
  server: "Something went wrong on our side and your enquiry was not sent. Please try again, or email us directly at alefllc@eim.ae.",
};

/**
 * The "Request a quote" form, a client component (invariant 11). It posts JSON to
 * `/contact/submit` and shows one of four states: idle, submitting (fields and button disabled),
 * success (the form is replaced by a confirmation) and error (a banner, plus a message next to
 * each field the server or the browser rejected). The browser checks only the three required
 * fields for instant feedback; the server is the authority and its per-field messages are shown
 * as they come (R-2). After a failure the typed values stay.
 *
 * The `website` field is a honeypot, hidden from people and assistive technology and out of the
 * tab order; a bot that fills it gets the same success answer and nothing is saved (R-3).
 * Gotcha: the form never shows the server's reason for a 429 or 500 beyond the banner, so the
 * page cannot be used to probe the limit; only the optional project type is free text (R-1).
 */
export function QuoteForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorKind, setErrorKind] = useState<ErrorKind>("server");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  /** Reads the trimmed value of one named input of the form. */
  function value(name: string): string {
    const el = formRef.current?.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
    return el?.value.trim() ?? "";
  }

  /** The browser-side check for the three required fields; the server repeats and extends it. */
  function check(): FieldErrors {
    const errors: FieldErrors = {};
    if (!value("name")) errors.name = "Please enter your name.";
    if (!EMAIL_RE.test(value("email"))) errors.email = "Please enter a valid email address.";
    if (!value("message")) errors.message = "Please tell us how we can help.";
    return errors;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors = check();
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setErrorKind("validation");
      setStatus("error");
      return;
    }
    setStatus("submitting");
    setFieldErrors({});
    try {
      const response = await fetch("/contact/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: value("name"),
          email: value("email"),
          phone: value("phone"),
          company: value("company"),
          projectType: value("projectType"),
          message: value("message"),
          website: (formRef.current?.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "",
        }),
      });
      if (response.status === 201) {
        setStatus("success");
        return;
      }
      if (response.status === 400) {
        const body = await response.json().catch(() => ({}));
        setFieldErrors((body?.errors ?? {}) as FieldErrors);
        setErrorKind("validation");
      } else {
        setErrorKind(response.status === 429 ? "rate_limit" : "server");
      }
    } catch {
      setErrorKind("server");
    }
    setStatus("error");
  }

  if (status === "success") {
    return (
      <div className={styles.success}>
        <p className={styles.received}>Request received</p>
        <h2>Thank you. We have your enquiry.</h2>
        <p>
          A member of the ALEF team will get back to you shortly. For anything urgent, call the Dubai office on{" "}
          <a href="tel:+97142513840">{PHONE}</a>.
        </p>
        <button type="button" onClick={() => setStatus("idle")}>
          Send another enquiry &rarr;
        </button>
      </div>
    );
  }

  const busy = status === "submitting";
  /** Attributes that tie an input to its error message. */
  const invalid = (field: Field) => ({
    "aria-invalid": fieldErrors[field] ? (true as const) : undefined,
    "aria-describedby": fieldErrors[field] ? `qf-${field}-err` : undefined,
    className: fieldErrors[field] ? styles.invalid : undefined,
  });
  /** The message shown under an input, when there is one. */
  const message = (field: Field) =>
    fieldErrors[field] ? (
      <p id={`qf-${field}-err`} className={styles.fieldError}>
        {fieldErrors[field]}
      </p>
    ) : null;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className={styles.form}>
      {status === "error" && (
        <div className={styles.banner} role="alert">
          {BANNERS[errorKind]}
        </div>
      )}

      <div>
        <label htmlFor="qf-name">
          Your Name<span className="aj-visually-hidden"> (required)</span>
        </label>
        <input id="qf-name" name="name" type="text" placeholder="Full name" autoComplete="name" maxLength={LIMITS.name} disabled={busy} aria-required="true" {...invalid("name")} />
        {message("name")}
      </div>

      <div>
        <label htmlFor="qf-email">
          Email<span className="aj-visually-hidden"> (required)</span>
        </label>
        <input id="qf-email" name="email" type="email" placeholder="you@company.com" autoComplete="email" maxLength={LIMITS.email} disabled={busy} aria-required="true" {...invalid("email")} />
        {message("email")}
      </div>

      <div>
        <label htmlFor="qf-phone">Phone (optional)</label>
        <input id="qf-phone" name="phone" type="tel" placeholder="+971 …" autoComplete="tel" maxLength={LIMITS.phone} disabled={busy} {...invalid("phone")} />
        {message("phone")}
      </div>

      <div>
        <label htmlFor="qf-company">Company (optional)</label>
        <input id="qf-company" name="company" type="text" placeholder="Company name" autoComplete="organization" maxLength={LIMITS.company} disabled={busy} {...invalid("company")} />
        {message("company")}
      </div>

      <div>
        <label htmlFor="qf-projectType">Project type (optional)</label>
        <input id="qf-projectType" name="projectType" type="text" placeholder="For example: rebar shop drawings" maxLength={LIMITS.projectType} disabled={busy} {...invalid("projectType")} />
        {message("projectType")}
      </div>

      <div>
        <label htmlFor="qf-message">
          How can we help?<span className="aj-visually-hidden"> (required)</span>
        </label>
        <textarea id="qf-message" name="message" rows={5} placeholder="Tell us about your project, scope or timeline." maxLength={LIMITS.message} disabled={busy} aria-required="true" {...invalid("message")} />
        {message("message")}
      </div>

      {/* Honeypot: off screen, hidden from assistive technology, out of the tab order. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor="qf-website">Website</label>
        <input id="qf-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {busy ? (
        <button type="button" disabled className={`aj-button ${styles.submit}`}>
          Sending&hellip;
        </button>
      ) : (
        <button type="submit" className={`aj-button ${styles.submit}`}>
          Send request
        </button>
      )}
    </form>
  );
}
