import type { ReactNode } from "react";

/** Render the copy's inline links: [label](href) becomes an anchor, everything
 *  else stays plain text. Only http(s), mailto, tel and site-relative hrefs
 *  pass through; anything else renders as its label only. */
export function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^()\s]+)\)/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const label = match[1];
    const href = match[2];
    if (isAllowedHref(href)) {
      parts.push(
        <a key={key++} href={href} {...(isExternal(href) ? { rel: "noopener noreferrer" } : {})}>
          {label}
        </a>
      );
    } else {
      parts.push(label);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function isAllowedHref(href: string): boolean {
  return /^(https?:\/\/|mailto:|tel:|\/)/i.test(href);
}

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:");
}
