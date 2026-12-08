import { Fragment } from "react";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/remove-timestamp-from-photo.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

// The timestamp task page: its own skeleton, not the guide's. A visitor here
// has one narrow job (a burned-in date stamp), so the page opens with the
// four steps as a bench strip the eye can walk in order, keeps the "why" as
// a short two-column aside pair, and closes with the rights check and the
// FAQ. Its one action is the tool's own verb, linked back to "/".
const strings = uiStringsFor(siteConfig.language ?? "en");

type Step = { title: string; body: string };
type Item = { title: string; body: string };
type Section = { id: string; title: string; body: string; items?: Item[]; steps?: Step[] };
type TimestampContent = {
  h1?: string;
  heroText?: string;
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections?: Section[];
  faq?: { question: string; answer: string }[];
};

export default function RemoveTimestampFromPhotoPage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as TimestampContent;
  const sections = c.sections ?? [];
  const primary = (c.ctas ?? []).find((cta) => cta.primary) ?? (c.ctas ?? [])[0];
  const secondary = (c.ctas ?? []).find((cta) => !cta.primary);
  const stepSection = sections.find((section) => (section.steps ?? []).length > 0);
  const steps = stepSection?.steps ?? [];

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
            {steps.length > 0 && (
              <section id={stepSection?.id} aria-labelledby={stepSection?.id ? `${stepSection.id}-h` : undefined}>
                <h2 id={stepSection?.id ? `${stepSection.id}-h` : undefined}>{stepSection?.title}</h2>
                {stepSection?.body
                  .split(/\n{2,}/)
                  .map((para, index) => (
                    <p key={index}>{renderInline(para)}</p>
                  ))}
                <ol className="step-strip">
                  {steps.map((step, index) => (
                    <li key={step.title} className="step-card">
                      <span className="step-num" aria-hidden="true">
                        {index + 1}
                      </span>
                      <h3>{step.title}</h3>
                      <p>{renderInline(step.body)}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <article className="prose reading">
              {sections
                .filter((section) => section !== stepSection)
                .map((section) => (
                  <section key={section.id} id={section.id}>
                    <h2>{section.title}</h2>
                    {section.body
                      .split(/\n{2,}/)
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
