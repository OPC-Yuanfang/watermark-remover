"use client";

// Fires one page_view per page view (see lib/analytics.ts): the first view of
// a browser tab, or a view arrived at from another host, is the entrance and
// carries {entrance: true, returning}. Renders nothing.
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/analytics";

export default function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    trackPageView();
  }, [pathname]);
  return null;
}
