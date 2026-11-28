import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import WatermarkTool, { type ToolSample } from "./WatermarkTool";
import siteConfig from "@/lib/site-config.json";
import home from "@/content/home.json";
import samplesManifest from "@/lib/samples.json";

type MediaAsset = { src: string; alt: string; caption: string; sectionId: string; rounded: string };
type Step = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body?: string | string[];
  steps?: Step[];
  items?: Step[];
};
type FaqItem = { question: string; answer: string };
type SampleEntry = {
  id: string;
  src: string;
  width: number;
  height: number;
  titleKey: string;
  altKey: string;
  labelKey: string;
  credit: string;
};

const strings = uiStringsFor(siteConfig.language ?? "en");
const s = strings as unknown as Record<string, string>;
const assetPlan = (siteConfig as unknown as { assetPlan?: { sectionMedia?: MediaAsset[] } }).assetPlan;
const mediaFor = (id: string): MediaAsset | undefined =>
  (assetPlan?.sectionMedia ?? []).find((m) => m.sectionId === id);

const sections = ((home as unknown as { sections?: Section[] }).sections ?? []);
const faq = ((home as unknown as { faq?: FaqItem[] }).faq ?? []);
const ctas = ((home as unknown as { ctas?: { label: string; href: string; primary?: boolean }[] }).ctas ?? []);

/** Render "[text](href)" inline links inside a paragraph of approved copy. */
function inlineLinks(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <a key={`link-${key++}`} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function Paragraphs({ text }: { text: string | string[] | undefined }) {
  const paras = Array.isArray(text) ? text : typeof text === "string" ? text.split(/\n\n+/) : [];
  return (
    <>
      {paras.map((paragraph, i) => (
        <p key={i}>{inlineLinks(paragraph)}</p>
      ))}
    </>
  );
}

function SectionPhoto({ media, wide }: { media: MediaAsset | undefined; wide?: boolean }) {
  if (!media) return null;
  return (
    <figure>
      <img
        src={media.src}
        alt={media.alt}
        loading="lazy"
        style={{ aspectRatio: media.rounded.replace(":", " / "), objectFit: "cover", width: wide ? "100%" : undefined }}
      />
      <figcaption>{media.caption}</figcaption>
    </figure>
  );
}

export default function HomePage() {
  const samples: ToolSample[] = (
    ((samplesManifest as unknown as { samples?: SampleEntry[] }).samples) ?? []
  ).map((entry) => ({
    id: entry.id,
    src: entry.src,
    w: entry.width,
    h: entry.height,
    label: s[entry.labelKey] ?? "",
    title: s[entry.titleKey] ?? "",
    alt: s[entry.altKey] ?? "",
    credit: entry.credit,
  }));

  const faqTitle = sections.find((sec) => sec.id === "faq")?.title ?? s.faqHeading;
  const faqItems = sections.find((sec) => sec.id === "faq")?.items ?? faq;

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" strings={strings} />
      <main id="main" className="site-main">
        <div className="bench">
          <div className="container bench-grid">
            <div className="bench-hero">
              <h1>{home.h1}</h1>
              <p className="lede">{home.heroText}</p>
              <div className="hero-ctas">
                {ctas.map((cta) =>
                  cta.primary ? (
                    <a key={cta.href} className="btn btn-primary" href={cta.href}>
                      {cta.label}
                    </a>
                  ) : (
                    <a key={cta.href} className="quiet-link" href={cta.href}>
                      {cta.label}
                    </a>
                  ),
                )}
              </div>
            </div>
            <div className="bench-tool">
              <WatermarkTool strings={strings} samples={samples} />
            </div>
          </div>
        </div>

        {sections
          .filter((sec) => sec.id !== "faq")
          .map((sec) => {
            if (sec.id === "how-it-works") {
              const media = mediaFor("how-it-works");
              return (
                <section key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className="split">
                      <div>
                        <div className="steps-grid steps-stack">
                          <ol>
                            {(sec.steps ?? []).map((step, i) => (
                              <li className="step-card" key={step.title}>
                                <span className="step-num">{i + 1}</span>
                                <h3>{step.title}</h3>
                                <p>{inlineLinks(step.body)}</p>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                      <SectionPhoto media={media} />
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "tips") {
              return (
                <section key={sec.id} className="section section-band" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className="panel-grid">
                      {(sec.items ?? []).map((item) => (
                        <div className="panel" key={item.title}>
                          <h3>{item.title}</h3>
                          <p>{inlineLinks(item.body)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "what-you-can-remove") {
              const media = mediaFor("what-you-can-remove");
              return (
                <section key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className="split">
                      <div>
                        <div className="remove-grid">
                          {(sec.items ?? []).map((item) => (
                            <div className="remove-item" key={item.title}>
                              <h3>{item.title}</h3>
                              <p>{inlineLinks(item.body)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <SectionPhoto media={media} />
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "privacy") {
              const media = mediaFor("privacy");
              return (
                <section key={sec.id} className="section section-band" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="privacy-split">
                      <div className="prose">
                        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                        <Paragraphs text={sec.body} />
                      </div>
                      <SectionPhoto media={media} />
                    </div>
                  </div>
                </section>
              );
            }
            return null;
          })}

        <section className="section section-tight" aria-labelledby="faq-heading">
          <div className="container">
            <div className="section-head">
              <h2 id="faq-heading">{faqTitle}</h2>
            </div>
            <div className="faq-list">
              {faqItems.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>{item.question}</summary>
                  <div className="faq-answer">
                    <p>{inlineLinks(item.answer)}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
