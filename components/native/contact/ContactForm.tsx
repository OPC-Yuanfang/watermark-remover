"use client";

import { useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

// The contact form. The site's own code posts it to the site's own Worker
// (POST /api/contact), which stores the message in D1 and answers; this
// component only reports what the Worker said, in the status line.
export default function ContactForm({ strings }: { strings: UiStrings }) {
  const [status, setStatus] = useState("");
  const [tone, setTone] = useState<"ok" | "error" | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setTone("error");
      setStatus(strings.formRequired);
      return;
    }
    setBusy(true);
    setTone(null);
    setStatus(strings.formSending);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, path: window.location.pathname }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (response.ok) {
        setTone("ok");
        setStatus(formatMessage(strings.formSent, { email }));
        form.reset();
      } else {
        setTone("error");
        setStatus(formatMessage(strings.formFailed, { detail: body.message ?? String(response.status) }));
      }
    } catch {
      setTone("error");
      setStatus(formatMessage(strings.formFailed, { detail: "the network request failed" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <div>
        <label htmlFor="contact-name">{strings.formName}</label>
        <input id="contact-name" name="name" type="text" className="field" autoComplete="name" />
      </div>
      <div>
        <label htmlFor="contact-email">{strings.formEmail}</label>
        <input id="contact-email" name="email" type="email" className="field" autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="contact-message">{strings.formMessage}</label>
        <textarea id="contact-message" name="message" className="field" required />
      </div>
      <button className="btn btn-primary" type="submit" disabled={busy} aria-disabled={busy || undefined}>
        {busy ? strings.formSending : strings.formSend}
      </button>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite" data-tone={tone ?? undefined}>
        {status}
      </p>
    </form>
  );
}
