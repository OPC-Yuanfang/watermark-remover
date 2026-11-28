import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/account.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

const strings = uiStringsFor(siteConfig.language ?? "en");

type AccountSection = { id: string; title: string; body: string };
type AccountContent = {
  h1?: string;
  heroText?: string;
  sections?: AccountSection[];
  faq?: { question: string; answer: string }[];
};

// The account page. The site launches free-first: sign-in and checkout are
// not connected yet, so there is no Sign in control here — the page says so
// plainly, shows the state a visitor is actually in (free, no account), and
// explains what the account area will hold once a plan can be bought.
export default function AccountPage({ content }: { content?: unknown }) {
  const c = (content ?? contentJson) as AccountContent;
  const sections = c.sections ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "Account & Billing"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
          </div>
        </div>
        <section className="section-tight">
          <div className="container">
            <div className="account-panel">
              <p className="account-status">{strings.accountSignedOut}</p>
              <p className="account-status">
                <strong>{strings.accountPlan}:</strong> {strings.accountNoPlan}
              </p>
              <p className="account-status">
                <a className="quiet-link" href="/pricing/">
                  {strings.seePlans}
                </a>
              </p>
            </div>
            <article className="prose reading" style={{ marginTop: "clamp(32px, 5vw, 52px)" }}>
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  {section.body
                    .split(/\n{2,}/)
                    .map((para, index) => (
                      <p key={index}>{renderInline(para)}</p>
                    ))}
                </section>
              ))}
            </article>
            <FaqList items={c.faq ?? []} heading={strings.faqHeading} />
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
