import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/pricing.json";
import plansData from "@/backend/plans.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";
import BillingSwitch from "./pricing/BillingSwitch";
import PlannedPhoto from "./shared/PlannedPhoto";

const strings = uiStringsFor(siteConfig.language ?? "en");

type PriceCta = { label: string; href: string; primary?: boolean; action?: string; product?: string };
type PlanTable = { caption?: string; columns?: string[]; rows?: { cells: string[] }[]; lastCheckedAt?: string };
type PricingSection = { id: string; title: string; body?: string; items?: { title: string; body: string }[]; table?: PlanTable };
type PricingContent = {
  h1?: string;
  heroText?: string;
  ctas?: PriceCta[];
  sections?: PricingSection[];
  faq?: { question: string; answer: string }[];
};

const plans = plansData as {
  tiers: Record<string, { label: string; price_monthly?: number; price_yearly?: number; price_once?: number; intro_first_month_price?: number; cloud_images_per_month?: number; cloud_images_total?: number; valid_days?: number; batch_size?: number; max_export_px?: number | null; video_seconds_max?: number; monthly_equivalent?: number }>;
};

function money(amount: number): string {
  const formatted = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return `$${formatted}`;
}

function includedList(tierId: string): ReactNode[] {
  const tier = plans.tiers[tierId];
  const lines: string[] = [];
  if (tierId === "free") {
    lines.push(strings.planIncTool);
    lines.push(formatMessage(strings.planIncExportCap, { px: String(tier.max_export_px) }));
    lines.push(strings.planIncBatchFree);
  } else if (tierId === "pro-annual") {
    lines.push(formatMessage(strings.planIncCloudYear, { n: tier.cloud_images_per_month! }));
    lines.push(formatMessage(strings.planIncBatchAny, { n: tier.batch_size! }));
    lines.push(strings.planIncExportFullYear);
  } else if (tierId === "pro") {
    lines.push(formatMessage(strings.planIncCloudMonth, { n: tier.cloud_images_per_month! }));
    lines.push(formatMessage(strings.planIncBatch, { n: tier.batch_size! }));
    lines.push(strings.planIncExportFull);
  } else if (tierId === "studio") {
    lines.push(formatMessage(strings.planIncCloudMonth, { n: tier.cloud_images_per_month! }));
    lines.push(formatMessage(strings.planIncBatch, { n: tier.batch_size! }));
    lines.push(formatMessage(strings.planIncExportCap, { px: String(tier.max_export_px) }));
    lines.push(formatMessage(strings.planIncVideo, { s: tier.video_seconds_max! }));
  } else if (tierId === "studio-annual") {
    lines.push(formatMessage(strings.planIncCloudYearStudio, { n: tier.cloud_images_per_month! }));
    lines.push(formatMessage(strings.planIncBatchAny, { n: tier.batch_size! }));
    lines.push(formatMessage(strings.planIncExportCapYear, { px: String(tier.max_export_px) }));
    lines.push(formatMessage(strings.planIncVideoAny, { s: tier.video_seconds_max! }));
  } else if (tierId === "cloud-pass") {
    lines.push(formatMessage(strings.planIncCloudTotal, { n: tier.cloud_images_total! }));
    lines.push(formatMessage(strings.planIncPassDays, { n: tier.valid_days! }));
    lines.push(formatMessage(strings.planIncBatchPass, { n: tier.batch_size! }));
    lines.push(strings.planIncExportFullPass);
    lines.push(strings.planIncNeverRenews);
  }
  return lines.map((line, index) => <li key={index}>{line}</li>);
}

// The big figure is always what a buyer pays today. Pro's first month is $3
// for new customers, so the monthly card leads with $3 and the regular $7
// stands struck-through beside it; the yearly cards lead with their monthly
// equivalent and say what is billed and how much it saves.
function priceBlock(tierId: string): ReactNode {
  const tier = plans.tiers[tierId];
  if (tierId === "pro") {
    return (
      <div className="plan-price">
        <span className="price-now">
          {money(tier.intro_first_month_price ?? 3)} <span className="price-was">{money(tier.price_monthly ?? 7)}</span>
        </span>
        <span className="price-after">{formatMessage(strings.thenLine, { price: money(tier.price_monthly ?? 7) })}</span>
        <span className="price-after">{strings.planIntroNote}</span>
      </div>
    );
  }
  if (tierId === "pro-annual" || tierId === "studio-annual") {
    const monthly = plans.tiers[tierId === "pro-annual" ? "pro" : "studio"];
    const save = Math.round((1 - (tier.price_yearly ?? 0) / ((monthly.price_monthly ?? 1) * 12)) * 100);
    return (
      <div className="plan-price">
        <span className="price-now">
          {money(tier.monthly_equivalent ?? 0)}
          <span className="price-per">{strings.pricePerMo}</span>
        </span>
        <span className="price-after">{formatMessage(strings.billedYearly, { price: money(tier.price_yearly ?? 0) })}</span>
        <span className="price-save">{formatMessage(strings.saveLine, { percent: save })}</span>
      </div>
    );
  }
  if (tierId === "cloud-pass") {
    return (
      <div className="plan-price">
        <span className="price-now">
          {money(tier.price_once ?? 14)} <span className="price-per">({strings.priceOnce})</span>
        </span>
        <span className="price-after">{formatMessage(strings.unitPrice, { price: "$0.175" })}</span>
      </div>
    );
  }
  if (tierId === "studio") {
    return (
      <div className="plan-price">
        <span className="price-now">
          {money(tier.price_monthly ?? 19)}
          <span className="price-per">{strings.pricePerMo}</span>
        </span>
        <span className="price-after">{strings.billedMonthly}</span>
      </div>
    );
  }
  // free
  return (
    <div className="plan-price">
      <span className="price-now">$0</span>
    </div>
  );
}

function planCard(item: { title: string; body: string }, tierId: string, featured: boolean, extraClass = ""): ReactNode {
  return (
    <div className={extraClass ? `plan-card ${extraClass}` : "plan-card"} data-featured={featured || undefined}>
            <h2>{item.title}</h2>
      {priceBlock(tierId)}
      {featured ? (
        <p className="plan-flag">{tierId.endsWith("-annual") ? strings.mostPopularAnnual : strings.mostPopular}</p>
      ) : null}
      <p className="plan-for">{renderInline(item.body)}</p>
      <ul className="plan-includes">{includedList(tierId)}</ul>
      {tierId === "free" ? (
        <a className="btn btn-secondary" href="/#tool">
          {strings.planCtaFree}
        </a>
      ) : (
        <button
          type="button"
          className={`btn ${featured ? "btn-primary" : "btn-secondary"}`}
          aria-disabled="true"
        >
          {strings.comingSoon}
        </button>
      )}
    </div>
  );
}

function dataTable(table: PlanTable, rowLabels: boolean): ReactNode {
  const columns = table.columns ?? [];
  return (
    <div className="table-scroll">
      <table className={rowLabels ? "compare compare-rows" : "compare"}>
        {table.caption ? <caption className="visually-hidden">{table.caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(table.rows ?? []).map((row, index) => (
            <tr key={index}>
              {rowLabels ? <th scope="row">{row.cells[0]}</th> : null}
              {row.cells.slice(rowLabels ? 1 : 0).map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function checkedNote(table: PlanTable): ReactNode {
  if (!table.lastCheckedAt) return null;
  const iso = table.lastCheckedAt;
  const shown = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const [before, after] = strings.tableChecked.split("{date}");
  return (
    <p className="table-note">
      {before}
      <time dateTime={iso}>{shown}</time>
      {after}
    </p>
  );
}

export default function PricingPage({ content }: { content?: unknown }) {
  const c = (content ?? contentJson) as PricingContent;
  const sections = c.sections ?? [];
  const plansSection = sections.find((section) => section.id === "plans");
  const comparisonSection = sections.find((section) => section.id === "comparison");
  const faqSection = sections.find((section) => section.id === "faq");
  const items = plansSection?.items ?? [];
  const itemByTitle = new Map(items.map((item) => [item.title, item]));
  const heroCta = (c.ctas ?? []).find((cta) => cta.action !== "checkout");

  const passItem = itemByTitle.get("Cloud Pass");

  const monthlyGroup =
    itemByTitle.has("Free") && itemByTitle.has("Pro") && itemByTitle.has("Studio") && passItem ? (
      <div className="plan-grid plan-grid-monthly">
        {planCard(itemByTitle.get("Free")!, "free", false)}
        {planCard(itemByTitle.get("Pro")!, "pro", true)}
        {planCard(itemByTitle.get("Studio")!, "studio", false)}
        {planCard(passItem, "cloud-pass", false)}
      </div>
    ) : null;
  // Cloud Pass is a one-time purchase and shows in the default (monthly)
  // group only: the billing switch keeps both groups in the HTML, so adding
  // it here as well would state its price and quota twice on the page.
  const yearlyGroup =
    itemByTitle.has("Pro yearly") && itemByTitle.has("Studio yearly") ? (
      <div className="plan-grid">
        {planCard(itemByTitle.get("Pro yearly")!, "pro-annual", true)}
        {planCard(itemByTitle.get("Studio yearly")!, "studio-annual", false)}
      </div>
    ) : null;

  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="page-hero page-hero-tight">
          <div className="container">
            <h1>{c.h1 ?? "Pricing"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
            {heroCta ? (
              <div className="hero-ctas">
                <a className="btn btn-secondary btn-small" href={heroCta.href}>
                  {heroCta.label}
                </a>
              </div>
            ) : null}
          </div>
        </div>

        {plansSection ? (
          <section className="section" id={plansSection.id}>
            <div className="container">
              <div className="section-head">
                <h2>{plansSection.title}</h2>
                {plansSection.body ? <p className="section-lede">{plansSection.body}</p> : null}
              </div>
              <BillingSwitch
                monthlyLabel={strings.billingMonthly}
                yearlyLabel={strings.billingYearly}
                groupLabel={strings.billingGroupLabel}
                monthly={monthlyGroup}
                yearly={yearlyGroup}
              />
              {plansSection.table ? dataTable(plansSection.table, false) : null}
              {plansSection.table ? checkedNote(plansSection.table) : null}
              <PlannedPhoto
                src="/images/pricing-studio-desk.png"
                alt="A small studio desk with a screen and parcels being packed"
                caption="A small studio desk with a screen and parcels being packed."
                ratio="3 / 1"
                className="plans-photo"
              />
            </div>
          </section>
        ) : null}

        {comparisonSection ? (
          <section className="section section-band" id={comparisonSection.id}>
            <div className="container">
              <div className="section-head">
                <h2>{comparisonSection.title}</h2>
                {comparisonSection.body ? <p className="section-lede">{comparisonSection.body}</p> : null}
              </div>
              {comparisonSection.table ? dataTable(comparisonSection.table, true) : null}
              {comparisonSection.table ? checkedNote(comparisonSection.table) : null}
            </div>
          </section>
        ) : null}

        <section className="section" id="faq">
          <div className="container">
            <FaqList items={c.faq ?? []} heading={faqSection?.title ?? strings.faqHeading} lede={faqSection?.body} />
            <p className="sales-note">
              {strings.renewNote}{" "}
              <a href="/refund-policy/">{strings.renewNoteLink}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
