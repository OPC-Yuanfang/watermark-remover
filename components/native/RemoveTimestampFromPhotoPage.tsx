import { Fragment } from "react";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/remove-timestamp-from-photo.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

// The timestamp task page: its own skeleton, not the guide's. A visitor here
// has one narrow job (a burned-in date stamp), so the page opens with the
// hero and the tool's own verb, then renders the sections in the copy's own
// order — the four-step strip sits where the brief puts it, as a real <ol>
// (the order lives in the list semantics, not a painted number) — and closes
// with the stamp FAQ and a final hand-back to the tool.
const strings = uiStringsFor(siteConfig.language ?? "en");

type Step = { title: string; body: string };
type Item = { title: string; body: string };
type Table = { headers: string[]; rows: string[][]; caption?: string };
type Section = { id: string; title: string; body: string; items?: Item[]; steps?: Step[]; table?: Table };
type TimestampContent = {
  h1?: string;
  heroText?: string;
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections?: Section[];
  faq?: { question: string; answer: string }[];
  faqHeading?: string;
};

export default function RemoveTimestampFromPhotoPage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as TimestampContent;
  const sections = c.sections ?? [];
  const primary = (c.ctas ?? []).find((cta) => cta.primary) ?? (c.ctas ?? [])[0];
  const secondary = (c.ctas ?? []).find((cta) => !cta.primary);

  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "Remove a timestamp from a photo"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
            <div className="hero-ctas">
              {primary ? (
                <a className="btn btn-primary" href={primary.href}>
                  {primary.label}
                </a>
              ) : null}
              {secondary ? (
                <a className="btn btn-secondary" href={secondary.href}>
                  {secondary.label}
                </a>
              ) : null}
            </div>
          </div>
        </div>

        <section className="section-tight">
          <div className="container">
            <article className="prose reading">
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  {section.body
                    .split(/\n{2,}/)
                    .map((para, index) => (
                      <p key={index}>{renderInline(para)}</p>
                    ))}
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
                      {section.table.caption ? (
                        <figcaption>{section.table.caption}</figcaption>
                      ) : null}
                    </figure>
                  ) : null}
                  {(section.steps ?? []).length > 0 ? (
                    <ol className="step-strip">
                      {(section.steps ?? []).map((step) => (
                        <li key={step.title} className="step-card">
                          <h3>{step.title}</h3>
                          <p>{renderInline(step.body)}</p>
                        </li>
                      ))}
                    </ol>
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

            {primary ? (
              <p className="page-close">
                <a className="btn btn-primary" href={primary.href}>
                  {primary.label}
                </a>
              </p>
            ) : null}
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
