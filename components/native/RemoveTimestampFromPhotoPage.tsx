import { Fragment } from "react";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/remove-timestamp-from-photo.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

// The timestamp guide ("How to Remove a Timestamp from a Photo"): the copy
// agent's frozen words in content/remove-timestamp-from-photo.json, rendered
// in the site's document family — the same header, footer, page hero,
// on-this-page line, prose column and FAQ list /how-it-works/ uses. No tool,
// no sign-in, no price: this page is content.
const strings = uiStringsFor(siteConfig.language ?? "en");

type GuideItem = { title: string; body: string };
type GuideSection = {
  id: string;
  title: string;
  body: string;
  items?: GuideItem[];
};
type GuideCta = { label: string; href: string; primary?: boolean };
type GuideContent = {
  h1?: string;
  heroText?: string;
  ctas?: GuideCta[];
  sections?: GuideSection[];
  faq?: { question: string; answer: string }[];
};

export default function RemoveTimestampFromPhotoPage({ content }: { content?: unknown }) {
  const c = (content ?? contentJson) as GuideContent;
  const sections = c.sections ?? [];
  const primary = (c.ctas ?? []).find((cta) => cta.primary) ?? (c.ctas ?? [])[0];
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "Remove a timestamp"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
            {primary ? (
              <div className="hero-ctas">
                <a className="btn btn-secondary btn-small" href={primary.href}>
                  {primary.label}
                </a>
              </div>
            ) : null}
          </div>
        </div>

        <section className="section-tight">
          <div className="container">
            {sections.length > 0 && (
              <nav className="doc-toc" aria-label={strings.onThisPage}>
                <h2 className="doc-toc-title">{strings.onThisPage}</h2>
                <ul>
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`}>{section.title}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <article className="prose reading">
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  {section.body
                    .split(/\n{2,}/)
                    .filter((para) => para.trim().length > 0)
                    .map((para, index) => (
                      <p key={index}>{renderInline(para)}</p>
                    ))}
                  {(section.items ?? []).map((item) => (
                    <Fragment key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderInline(item.body)}</p>
                    </Fragment>
                  ))}
                </section>
              ))}
            </article>
            <FaqList items={c.faq ?? []} heading={strings.faqHeading} />
            <section className="section section-tight closing-section" aria-label="Back to the tool">
              <div className="container closing-inner">
                <p className="closing-line">One brush pass covers the digits, the fill rebuilds what sat behind them, and the photo keeps its whole frame.</p>
                <a className="quiet-link" href="/">
                  Remove a timestamp
                </a>
              </div>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
