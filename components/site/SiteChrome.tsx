"use client";

// The site's shared chrome: the slim header and the footer every page
// renders. The header is a client component so aria-current follows the real
// URL (usePathname), never each page's memory of where it is. Both components'
// words come from lib/ui-strings.ts (passed in by the page) and their links
// from lib/site-config.json (config.nav, config.footerGroups,
// config.brandLogo, config.footerNote).
//
// The chrome contract this file keeps:
// - SiteHeader and SiteFooter are named exports a page can render directly;
// - every config.nav link renders with aria-current="page" on the current
//   one, driven by usePathname;
// - the brand mark (config.brandLogo) links home and names the site;
// - every config.footerGroups group renders as a titled column of links;
// - the header's main action sits on the far right and opens the tool;
// - a skip link is the first focusable element of the page.

import { usePathname } from "next/navigation";
import { SiteEvents } from "../SiteEvents";

export type ChromeNavLink = { label: string; href: string };
export type ChromeConfig = {
  brandName: string;
  brandLogo?: string | null;
  nav?: ChromeNavLink[];
  footerGroups?: { title: string; links: ChromeNavLink[] }[];
  footerNote?: string;
  contentUpdated?: string;
  title?: string;
};

export type ChromeStrings = {
  skipToContent: string;
  brandHome: string;
  openTool: string;
  navMain: string;
  footerBlurb: string;
  footerUpdated: string;
  menuLabel?: string;
};

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:");
}

function normalizeHref(href: string): string {
  const path = href.split("#")[0] || "/";
  if (!path.endsWith("/")) return path + "/";
  return path;
}

function isCurrent(href: string, here: string): boolean {
  return normalizeHref(href) === here;
}

export function SiteHeader({
  config,
  currentPath = "",
  strings,
}: {
  config: ChromeConfig;
  currentPath?: string;
  strings: ChromeStrings;
}) {
  const nav = config.nav ?? [];
  const pathname = usePathname() ?? (currentPath === "" ? "/" : currentPath);
  const here = normalizeHref(pathname);
  const navLinks = nav.map((link) => {
    const current = isCurrent(link.href, here);
    return (
      <a
        key={link.href}
        className="nav-link"
        href={link.href}
        aria-current={current ? "page" : undefined}
      >
        {link.label}
      </a>
    );
  });
  return (
    <header className="site-header">
      {/* The measurement kit's watcher: page_view, tool steps, exports and the selling funnel on every page that carries the header. */}
      <SiteEvents />
      <div className="container">
        <a className="skip-link" href="#main">
          {strings.skipToContent}
        </a>
        <a className="brand" href="/" aria-label={strings.brandHome}>
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="" width={30} height={30} />
          ) : (
            <BrandMark />
          )}
          <span>{config.brandName}</span>
        </a>
        <nav className="site-nav" aria-label={strings.navMain}>
          {navLinks}
          <a className="btn btn-primary btn-small btn-header-cta" href="/#tool">
            {strings.openTool}
          </a>
        </nav>
        <details className="mobile-nav">
          <summary>{strings.menuLabel ?? "Menu"}</summary>
          <nav className="mobile-nav-panel" aria-label={strings.navMain}>
            {navLinks}
            <a className="btn btn-primary btn-small" href="/#tool">
              {strings.openTool}
            </a>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({
  config,
  strings,
  year = new Date().getFullYear(),
}: {
  config: ChromeConfig;
  strings: ChromeStrings;
  year?: number;
}) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="brand" href="/" aria-label={config.brandName}>
              {config.brandLogo ? (
                <img src={config.brandLogo} alt="" width={30} height={30} />
              ) : (
                <BrandMark />
              )}
              <span>{config.brandName}</span>
            </a>
            <p>{strings.footerBlurb}</p>
          </div>
          {groups.map((group) => (
            <div className="footer-col" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    {isExternal(link.href) ? (
                      <a href={link.href} rel="noopener noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <a href={link.href}>{link.label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
        <p className="footer-line">
          © {year} {config.brandName}
          {config.contentUpdated ? (
            <>
              {". "}
              {strings.footerUpdated}{" "}
              <time dateTime={config.contentUpdated}>
                {new Date(`${config.contentUpdated}T00:00:00Z`).toLocaleDateString("en-US", {
                  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
                })}
              </time>
            </>
          ) : null}
          {" · "}
          <a className="made-with" href="https://shipsite.ai" rel="noopener noreferrer">
            Made with ShipSite.ai
          </a>
        </p>
      </div>
    </footer>
  );
}

/** The brand mark drawn in code: a frame with a brush pass crossing it out. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={30}
      height={30}
      aria-hidden="true"
      className={className}
      focusable="false"
    >
      <rect x="3" y="3" width="26" height="26" rx="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="M8 21.5 21.5 8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M9 24 24 9"
        stroke="#e84855"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
