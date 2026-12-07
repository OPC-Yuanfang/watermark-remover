import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/refund-policy.json";
import { LegalDoc, type DocContent } from "./doc/LegalDoc";

const strings = uiStringsFor(siteConfig.language ?? "en");

export default function RefundPolicyPage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as DocContent;
  const primary = (c.ctas ?? []).find((cta) => cta.primary) ?? (c.ctas ?? [])[0];
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <LegalDoc
          content={c}
          onThisPage={strings.onThisPage}
          faqHeading={strings.faqHeading}
          cta={
            primary ? (
              <a className="btn btn-secondary btn-small" href={primary.href}>
                {primary.label}
              </a>
            ) : null
          }
        />
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
