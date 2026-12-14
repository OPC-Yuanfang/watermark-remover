"use client";

import { useRef, type ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import WatermarkTool, { type ToolSample, type WatermarkToolHandle } from "./WatermarkTool";
import SampleTiles, { SampleTileButtons } from "./SampleTiles";
import PlannedPhoto from "./shared/PlannedPhoto";
import { imageDerivatives } from "@/lib/images";
import siteConfig from "@/lib/site-config.json";
import home from "@/content/home.json";
import samplesManifest from "@/lib/samples.json";

type Step = { title: string; body: string };
type SectionTable = {
  caption?: string;
  columns: string[];
  rows: { cells: string[] }[];
};
type SectionCta = { label: string; href: string };
type Section = {
  id: string;
  title: string;
  body?: string | string[];
  steps?: Step[];
  items?: Step[];
  pairs?: HomePair[];
  table?: SectionTable;
  cta?: SectionCta;
};
type FaqItem = { title: string; body: string };
type HomePair = {
  before: string;
  after: string;
  width: number;
  height: number;
  beforeAlt: string;
  afterAlt: string;
  caption: string;
};
type SampleEntry = {
  id: string;
  src: string;
  width: number;
  height: number;
  titleKey: string;
  altKey: string;
  labelKey: string;
  credit: string;
  sourceUrl: string;
  marks?: { x: number; y: number; w: number; h: number }[];};

const strings = uiStringsFor(siteConfig.language ?? "en");
const s = strings as unknown as Record<string, string>;

const sections = ((home as unknown as { sections?: Section[] }).sections ?? []);
const faq = ((home as unknown as { faq?: FaqItem[] }).faq ?? []);
const ctas = ((home as unknown as { ctas?: { label: string; href: string; primary?: boolean }[] }).ctas ?? []);
const homeLoose = home as unknown as {
  closing?: { title?: string; text: string; action: { label: string; href: string } };
  sections?: { id: string; title?: string; body?: string }[];
};
/* the frozen home copy carries its closing section as a section row; the page
   renders it with its #closing anchor and a link back to the tool */
const closingSection = (homeLoose.sections ?? []).find((sec) => sec.id === "closing");
const closing = homeLoose.closing ??
  (closingSection
    ? {
        title: closingSection.title,
        text: closingSection.body ?? "",
        action: { label: "Add a photo to start", href: "#tool" },
      }
    : null);

/** Render "[text](href)" inline links inside a paragraph of approved copy. */
function inlineLinks(text: string | undefined): ReactNode[] {
  const parts: ReactNode[] = [];
  if (!text) return parts;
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
  const paras = Array.isArray(text)
    ? text.flatMap((item) => (typeof item === "string" ? item.split(/\n\n+/) : []))
    : typeof text === "string"
      ? text.split(/\n\n+/)
      : [];
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flushList = (key: string) => {
    if (list.length > 0) {
      blocks.push(
        <ul key={key}>
          {list.map((item, i) => (
            <li key={i}>{inlineLinks(item)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  paras.forEach((paragraph, i) => {
    const lines = paragraph.split("\n");
    if (lines.every((line) => line.startsWith("- "))) {
      lines.forEach((line) => list.push(line.slice(2)));
    } else if (lines.length === 1 && lines[0].startsWith("### ")) {
      flushList(`list-${i}`);
      blocks.push(<h3 key={`head-${i}`}>{inlineLinks(lines[0].slice(4))}</h3>);
    } else {
      flushList(`list-${i}`);
      blocks.push(<p key={`para-${i}`}>{inlineLinks(paragraph)}</p>);
    }
  });
  flushList("list-last");
  return <>{blocks}</>;
}

/** A wordless picture of the three steps: brush the mark, the fill rebuilds
 * those pixels from the photo around them, the rest stays untouched. */
/** The tool's own before/after on one of the licensed sample photos: the
 * demo caption mark (top) and the same corner after the on-device fill
 * rebuilt it (bottom; scripts/make-after.cjs produced this file). */
function ProofPair() {
  const after = imageDerivatives("/images/made-clean-desk-corner.jpg");
  return (
    <figure className="proof-pair">
      <div className="proof-cells">
        <img
          src="/samples/sample-desk-corner.jpg"
          alt="Before: the sample living-room photo, with a small translucent corner mark in the top-left corner"
          width={1600}
          height={1068}
          loading="lazy"
        />
        <picture>
          {(after?.sources ?? []).map((source) => (
            <source
              key={source.type}
              type={source.type}
              srcSet={source.srcSet}
              sizes="(min-width: 1180px) 280px, calc(100vw - 48px)"
            />
          ))}
          <img
            src="/images/made-clean-desk-corner.jpg"
            alt="After: the same top-left corner after the tool's fill rebuilt the pixels — the caption mark is gone"
            width={1600}
            height={1068}
            loading="lazy"
          />
        </picture>
      </div>
      <figcaption>
        A demo caption mark added to this licensed sample photo (left), and the same corner after the tool on this page rebuilt those pixels (right).
      </figcaption>
    </figure>
  );
}

/** A wordless map of the marks the guides walk: each cell is a photo frame
 * with the mark drawn where it usually sits — the corner logo, the text
 * line, the corner date stamp — plus the tool's brush-fill loop. */
function GuideMapFigure() {
  const cells = [
    { x: 20, label: "Corner logo" },
    { x: 260, label: "Text line" },
    { x: 500, label: "Date stamp" },
    { x: 740, label: "The loop" },
  ];
  return (
    <figure className="diagram-figure">
      <svg
        viewBox="0 0 960 236"
        role="img"
        aria-label="Four photo frames: a corner logo mark, a text line across the middle, a date stamp in the bottom-right corner, and the tool's brush-then-fill loop"
      >
        {cells.map((cell) => (
          <g key={cell.x}>
            <rect
              x={cell.x}
              y={16}
              width={200}
              height={150}
              rx={10}
              fill="var(--panel, #1a2233)"
              stroke="var(--edge, #33405c)"
            />
            <text x={cell.x + 100} y={196} textAnchor="middle" className="guide-map-label">
              {cell.label}
            </text>
          </g>
        ))}
        {/* corner logo */}
        <rect x={38} y={34} width={36} height={36} rx={6} fill="var(--accent, #e84855)" />
        {/* text line across the middle */}
        <rect x={290} y={80} width={140} height={10} rx={5} fill="var(--accent, #e84855)" />
        <rect x={310} y={98} width={100} height={10} rx={5} fill="var(--accent, #e84855)" opacity={0.75} />
        {/* date stamp, bottom-right */}
        <rect x={646} y={128} width={56} height={20} rx={4} fill="var(--accent, #e84855)" />
        {/* brush-then-fill loop */}
        <path
          d="M 840 91 a 26 26 0 1 1 -8 -19"
          fill="none"
          stroke="var(--accent, #e84855)"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <polygon points="846,66 828,74 842,84" fill="var(--accent, #e84855)" />
      </svg>
      <figcaption>The marks the guides walk, and where each usually sits in the frame.</figcaption>
    </figure>
  );
}

/** One real-example pair from the home copy: the marked licensed sample on
 * the left, the tool's own committed output on the right (produced by
 * scripts/make-example-afters.cjs). */
function ExamplePair({ pair }: { pair: HomePair }) {
  const after = imageDerivatives(pair.after);
  return (
    <figure className="proof-pair">
      <div className="proof-cells">
        <img
          src={pair.before}
          alt={pair.beforeAlt}
          width={pair.width}
          height={pair.height}
          loading="lazy"
          style={{ aspectRatio: `${pair.width} / ${pair.height}` }}
        />
        <picture>
          {(after?.sources ?? []).map((source) => (
            <source
              key={source.type}
              type={source.type}
              srcSet={source.srcSet}
              sizes="(min-width: 1180px) 346px, calc(100vw - 48px)"
            />
          ))}
          <img
            src={pair.after}
            alt={pair.afterAlt}
            width={pair.width}
            height={pair.height}
            loading="lazy"
            style={{ aspectRatio: `${pair.width} / ${pair.height}` }}
          />
        </picture>
      </div>
      <figcaption>{pair.caption}</figcaption>
    </figure>
  );
}

/** The privacy section's anchor: the whole job drawn inside one browser tab,
 * with the one connection it never makes crossed out. Drawn in code because
 * the point is the boundary, not the pixels. */
function PrivateFlowDiagram() {
  return (
    <figure className="diagram-figure private-flow">
      <div className="ss-scroll private-scroll">
        <svg viewBox="0 0 760 336" role="img" aria-labelledby="private-flow-title private-flow-desc">
          <title id="private-flow-title">The whole job runs inside one browser tab</title>
          <desc id="private-flow-desc">
            Add a photo, brush the mark, download the cleaned PNG: every step inside your browser,
            with the line out to a server crossed out.
          </desc>
          {/* the browser tab the job lives in */}
          <rect x="30" y="16" width="700" height="222" rx="14" fill="#1a2233" stroke="#33405c" strokeWidth="1" />
          <line x1="30" y1="56" x2="730" y2="56" stroke="#33405c" strokeWidth="1" />
          <circle cx="56" cy="36" r="5" fill="#33405c" />
          <circle cx="74" cy="36" r="5" fill="#33405c" />
          <circle cx="92" cy="36" r="5" fill="#33405c" />
          <rect x="140" y="27" width="330" height="18" rx="9" fill="#10141f" />
          <text x="152" y="40" fontSize="13" fill="#9ad1c7">this page · runs in your browser</text>
          {/* the three steps, left to right */}
          <rect x="65" y="92" width="180" height="76" rx="10" fill="#10141f" stroke="#33405c" strokeWidth="1" />
          <text x="155" y="126" fontSize="15" fontWeight="700" fill="#eef1f7" textAnchor="middle">Add a photo</text>
          <text x="155" y="148" fontSize="13" fill="#a9b4c4" textAnchor="middle">opened by your browser</text>
          <rect x="290" y="92" width="180" height="76" rx="10" fill="#10141f" stroke="#33405c" strokeWidth="1" />
          <text x="380" y="126" fontSize="15" fontWeight="700" fill="#eef1f7" textAnchor="middle">Brush the mark</text>
          <text x="380" y="148" fontSize="13" fill="#a9b4c4" textAnchor="middle">nothing is sent</text>
          <rect x="515" y="92" width="180" height="76" rx="10" fill="#10141f" stroke="#33405c" strokeWidth="1" />
          <text x="605" y="126" fontSize="15" fontWeight="700" fill="#eef1f7" textAnchor="middle">Download the PNG</text>
          <text x="605" y="148" fontSize="13" fill="#a9b4c4" textAnchor="middle">saved by your browser</text>
          <line x1="251" y1="130" x2="280" y2="130" stroke="#9ad1c7" strokeWidth="2" />
          <polygon points="280,123 292,130 280,137" fill="#9ad1c7" />
          <line x1="476" y1="130" x2="502" y2="130" stroke="#9ad1c7" strokeWidth="2" />
          <polygon points="502,123 514,130 502,137" fill="#9ad1c7" />
          {/* the one connection the tool never makes */}
          <line x1="380" y1="238" x2="380" y2="266" stroke="#e84855" strokeWidth="2" strokeDasharray="6 4" />
          <line x1="356" y1="238" x2="404" y2="266" stroke="#e84855" strokeWidth="3" strokeLinecap="round" />
          <line x1="404" y1="238" x2="356" y2="266" stroke="#e84855" strokeWidth="3" strokeLinecap="round" />
          <rect x="290" y="266" width="180" height="54" rx="12" fill="none" stroke="#e84855" strokeWidth="1.5" />
          <text x="380" y="298" fontSize="14" fill="#e84855" textAnchor="middle">a server</text>
          <text x="728" y="280" fontSize="13" fill="#e84855" textAnchor="end">The one connection the tool</text>
          <text x="728" y="296" fontSize="13" fill="#e84855" textAnchor="end">never makes: nothing uploads.</text>
          <text x="728" y="312" fontSize="13" fill="#e84855" textAnchor="end">The tool works offline too.</text>
        </svg>
      </div>
      <figcaption>
        Every step, from opening your photo to saving the cleaned PNG, stays inside this browser tab.
        To see the boundary yourself: load this page, switch your device to airplane mode, then add
        a photo, brush the mark and save. The three boxes above run exactly the same.
      </figcaption>
    </figure>
  );
}

export default function HomePage() { // authored native page
  const toolRef = useRef<WatermarkToolHandle | null>(null);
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
    sourceUrl: entry.sourceUrl,
    marks: entry.marks,
  }));

  const faqTitle = sections.find((sec) => sec.id === "faq")?.title ?? s.faqHeading;
  const faqItems = sections.find((sec) => sec.id === "faq")?.items ?? faq;

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="bench">
          <div className="container bench-grid">
            <h1 className="bench-h1">{home.h1}</h1>
            <div className="bench-tool">
              <WatermarkTool
                ref={toolRef}
                strings={strings}
                side={<SampleTileButtons samples={samples} toolRef={toolRef} />}
              />
            </div>
            <SampleTiles
              samples={samples}
              heading={s.samplesHeading}
              intro={s.samplesIntro}
            />
            <div className="bench-foot">
              <p className="lede bench-lede">{home.heroText}</p>
              <div className="hero-ctas">
                {ctas.map((cta) => (
                  <a key={cta.href} className="quiet-link" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </div>
            </div>
            <PlannedPhoto
              src="/images/hero-reveal-bench.png"
              alt="Hands sorting printed photographs over a light table in a dim room"
              caption="Photographs on a light table: the bench where marks are found and taken out."
              ratio="3 / 1"
              className="bench-photo"
            />
          </div>
        </div>

        {sections
          .filter((sec) => sec.id !== "faq")
          .map((sec) => {
            if (sec.id === "how-it-works") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className="split">
                      <div>
                        <div className="steps-grid steps-stack">
                          <ol>
                            {(sec.steps ?? []).map((step) => (
                              <li className="step-card" key={step.title}>
                                                                <h3>{step.title}</h3>
                                <p>{inlineLinks(step.body)}</p>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-date-stamp.png"
                          alt="A compact camera and printed photographs on a desk"
                          caption="A compact camera and printed photographs on a desk."
                          ratio="3 / 2"
                          sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "real-examples") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="pairs-grid">
                      {(sec.pairs ?? []).map((pair) => (
                        <ExamplePair key={pair.after} pair={pair} />
                      ))}
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "online-free") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className={sec.table ? "privacy-split" : "privacy-split prose-only"}>
                      <div className="prose">
                        <Paragraphs text={sec.body} />
                      </div>
                    {sec.table ? (
                      <figure className="diagram-figure">
                        <div className="ss-scroll">
                          <table className="compare compare-rows">
                            {typeof sec.table.caption === "string" ? (
                              <caption className="visually-hidden">{sec.table.caption}</caption>
                            ) : null}
                            <thead>
                              <tr>
                                {sec.table.columns.map((column, i) => (
                                  <th key={i} scope="col">{column}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sec.table.rows.map((row, i) => (
                                <tr key={i}>
                                  {row.cells.map((cell, j) =>
                                    j === 0 ? (
                                      <th key={j} scope="row">{cell}</th>
                                    ) : (
                                      <td key={j}>{cell}</td>
                                    ),
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <figcaption>
                          {typeof sec.table.caption === "string" ? sec.table.caption : null}
                        </figcaption>
                      </figure>
                    ) : null}
                    </div>
                    {sec.cta ? (
                      <p className="section-cta-line">
                        <a className="quiet-link" href={sec.cta.href}>
                          {sec.cta.label}
                        </a>
                      </p>
                    ) : null}
                  </div>
                </section>
              );
            }
            if (sec.id === "free-and-private") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="panel-grid">
                      {(sec.items ?? []).map((item) => (
                        <div className="panel" key={item.title}>
                          <h3>{item.title}</h3>
                          <p>{inlineLinks(item.body)}</p>
                        </div>
                      ))}
                    </div>
                    <PrivateFlowDiagram />
                  </div>
                </section>
              );
            }
            if (sec.id === "tips" || sec.id === "guides") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="panel-grid">
                      {(sec.items ?? []).map((item) => (
                        <div className="panel" key={item.title}>
                          <h3>{item.title}</h3>
                          <p>{inlineLinks(item.body)}</p>
                        </div>
                      ))}
                    </div>
                    <GuideMapFigure />
                  </div>
                </section>
              );
            }
            if (sec.id === "what-you-can-remove") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                    </div>
                    <div className="remove-grid">
                      {(sec.items ?? []).map((item) => (
                        <div className="remove-item" key={item.title}>
                          <h3>{item.title}</h3>
                          <p>{inlineLinks(item.body)}</p>
                        </div>
                      ))}
                    </div>
                    <div className="proof-row">
                      <PlannedPhoto
                        src="/images/section-product-shots.png"
                        alt="Product shots of handmade goods laid out on a wooden table"
                        caption="Product shots of handmade goods laid out on a wooden table."
                        ratio="16 / 9"
                        sizes="(min-width: 1180px) 740px, calc(100vw - 48px)"
                      />
                      <ProofPair />
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "privacy") {
              return (
                <section id={sec.id} key={sec.id} className="section section-band" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="privacy-split">
                      <div className="prose">
                        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                        <Paragraphs text={sec.body} />
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-privacy-laptop.png"
                          alt="A person editing photos on a laptop at a home desk in daylight"
                          caption="A person editing photos on a laptop at a home desk in daylight."
                          ratio="4 / 3"
                          sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }
            return null;
          })}

        <section className="section section-tight" id="faq" aria-labelledby="faq-heading">
          <div className="container">
            <div className="section-head">
              <h2 id="faq-heading">{faqTitle}</h2>
            </div>
            <div className="privacy-split faq-split">
              <div className="faq-list">
                {faqItems.map((item) => (
                  <details key={item.title} className="faq-item">
                    <summary>{item.title}</summary>
                    <div className="faq-answer">
                      <p>{inlineLinks(item.body)}</p>
                    </div>
                  </details>
                ))}
              </div>
              <div className="media-col">
                <ProofPair />
              </div>
            </div>
          </div>
        </section>

        {closing ? (
          <section id="closing" className="section section-tight closing-section" aria-labelledby="closing-title">
            <div className="container closing-inner">
              {closing.title ? <h2 id="closing-title">{closing.title}</h2> : null}
              <p className="closing-line">{closing.text}</p>
              <a className="quiet-link" href={closing.action.href}>
                {closing.action.label}
              </a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
