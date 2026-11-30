// The site's one analytics helper (plan owner-accounts.md, "Events"): every
// event the site reports goes through trackEvent, which (1) pushes
// {name, path, at} to window.__shipsiteEvents for QA and Studio's data view,
// (2) forwards to the vendor queues the page has loaded (production only —
// the queues only exist there), and (3) POSTs {name, path, props} to this
// site's own Worker at /api/_site/events. Events carry names, paths and a few
// short props — never what the visitor typed or uploaded, never an email.

export type EventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: string }[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options?: { props?: EventProps }) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

export function trackEvent(name: string, props?: EventProps): void {
  if (typeof window === "undefined") return;
  try {
    const path = window.location.pathname;
    const safeProps: EventProps = props ?? {};
    (window.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() });
    const payload = JSON.stringify({ name, path, props: safeProps });
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/_site/events", blob);
    } else {
      void fetch("/api/_site/events", {
        method: "POST",
        body: payload,
        keepalive: true,
        headers: { "Content-Type": "application/json" },
      }).catch(() => {});
    }
    window.gtag?.("event", name, safeProps);
    window.plausible?.(name, { props: safeProps });
    window.clarity?.("event", name);
  } catch {
    // analytics must never break the tool
  }
}

// page_view, one per page view. The first view of a browser tab (a
// sessionStorage flag) or a visit from another host is the entrance — the
// owner's visit count — and carries {entrance: true} plus returning, which
// says whether this browser opened the site on an earlier day (a date in
// localStorage, never an id and nothing personal). Later views in the same
// tab carry neither flag. The entrance's path is kept for the visit so
// checkout events can carry their landing page.
export function trackPageView(): void {
  if (typeof window === "undefined") return;
  try {
    let firstInTab = false;
    try {
      firstInTab = !window.sessionStorage.getItem("shipsite:seen");
      window.sessionStorage.setItem("shipsite:seen", "1");
    } catch {}
    let fromAnotherHost = false;
    try {
      fromAnotherHost =
        Boolean(document.referrer) && new URL(document.referrer).host !== window.location.host;
    } catch {}
    const entrance = firstInTab || fromAnotherHost;
    let returning = false;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const firstDay = window.localStorage.getItem("shipsite:first-day");
      if (!firstDay) window.localStorage.setItem("shipsite:first-day", today);
      else if (firstDay < today) returning = true;
    } catch {}
    const props: EventProps = {};
    if (entrance) {
      props.entrance = true;
      props.returning = returning;
      try {
        window.sessionStorage.setItem("shipsite:landing", window.location.pathname);
      } catch {}
    }
    trackEvent("page_view", props);
  } catch {}
}

// The path the visit landed on (kept from the entrance page view), sent with
// checkout so the webhook's purchase can carry it back to the owner.
export function landingPath(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.sessionStorage.getItem("shipsite:landing") ?? undefined;
  } catch {
    return undefined;
  }
}
