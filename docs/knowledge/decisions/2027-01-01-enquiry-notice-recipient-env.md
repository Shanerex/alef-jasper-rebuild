tags: [enquiries, email, site-settings]
Enquiry notices go to the `ENQUIRY_TO` variable, not to the `recipients` list in Site settings, which is labelled "not used" in `/admin` (ALEF-017).
Why: an edit in the admin must not be able to redirect or stop enquiries. With `RESEND_API_KEY` set, the app refuses to start without `ENQUIRY_TO` and `MAIL_FROM`.
