"use client";

import { useEffect, useState } from "react";

type SignInStrings = Record<string, string>;

/** The account page's signed-out panel: the sign-in control, the plan line
 * and, when the Worker sent the visitor back with ?signin=unavailable (no
 * Google client on this Worker yet), a human line saying so. */
export function SignInPanel({ strings }: { strings: SignInStrings }) {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("signin=unavailable")) {
      setPending(true);
    }
  }, []);

  return (
    <div className="account-panel">
      {pending ? (
        <p className="account-status" data-tone="muted" role="status">
          {strings.accountSignInPending}
        </p>
      ) : null}
      <p className="account-status">{strings.accountSignedOut}</p>
      <p className="account-status">
        <a className="btn btn-primary" data-shipsite-google-login href="/api/auth/start">
          {strings.signIn}
        </a>
      </p>
      <p className="account-status">
        <strong>{strings.accountPlan}:</strong> {strings.accountNoPlan}
      </p>
      <p className="account-status">
        <a className="quiet-link" href="/pricing/">
          {strings.seePlans}
        </a>
      </p>
    </div>
  );
}
