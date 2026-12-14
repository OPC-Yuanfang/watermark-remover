import { Fragment } from "react";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/how-it-works.json";
import { renderInline } from "@/lib/inline";
import { BodyBlocks } from "@/components/shared/BodyBlocks";
import { FaqList } from "./shared/Faq";

// The methodology guide ("How Does Watermark Removal Work?"): the copy
// agent's frozen words in content/how-it-works.json, rendered in the site's
// document family — the same header, footer, page hero, on-this-page line,
// prose column and FAQ list /refund-policy/ and /terms/ use. No tool, no
// sign-in, no price: this page is content.
const strings = uiStringsFor(siteConfig.language ?? "en");

type GuideItem = { title: string; body: string };
type GuideTable = { caption?: string; headers: string[]; rows: string[][] };
type GuideSection = { id: string; title: string; body: string; items?: GuideItem[]; table?: GuideTable };
type GuideCta = { label: string; href: string; primary?: boolean };
type GuideContent = {
  h1?: string;
  heroText?: string;
  ctas?: GuideCta[];
  sections?: GuideSection[];
  faq?: { question: string; answer: string }[];
  faqHeading?: string;
};

export default function HowItWorksPage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as GuideContent;
  const sections = c.sections ?? [];
  const ctas = c.ctas ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "How it works"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
            {ctas.length > 0 ? (
              <div className="hero-ctas">
                {ctas.map((cta) => (
                  <a
                    key={cta.label}
                    className={`btn btn-small ${cta.primary ? "btn-primary" : "btn-secondary"}`}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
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
                  <li>
                    <a href="#faq">{c.faqHeading ?? strings.faqHeading}</a>
                  </li>
                </ul>
              </nav>
            )}
            <article className="prose reading">
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  <BodyBlocks text={section.body} />
                  {section.table ? (
                    <figure className="guide-figure">
                      <div className="table-scroll">
                        <table className="compare compare-rows">
                          <thead>
                            <tr>
                              {section.table.headers.map((h) => (
                                <th key={h}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {section.table.rows.map((row) => (
                              <tr key={row[0]}>
                                <th scope="row">{row[0]}</th>
                                {row.slice(1).map((cell, i) => (
                                  <td key={i}>{renderInline(cell)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {section.table.caption ? <figcaption>{section.table.caption}</figcaption> : null}
                    </figure>
                  ) : null}
                  {(section.items ?? []).map((item) => (
                    <Fragment key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderInline(item.body)}</p>
                    </Fragment>
                  ))}
                </section>
              ))}
            </article>
            <FaqList
              items={c.faq ?? []}
              heading={c.faqHeading ?? strings.faqHeading}
              id="faq"
            />
            <section className="section section-tight closing-section" aria-label="Back to the tool">
              <div className="container closing-inner">
                <p className="closing-line">The theory is short because the tool is: mark the watermark, run the fill, keep the photo.</p>
                <a className="quiet-link" href="/">
                  Remove a watermark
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
