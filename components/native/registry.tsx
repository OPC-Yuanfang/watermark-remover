import type { ComponentType } from "react";

import ContactPage from "./ContactPage";
import HomePage from "./HomePage";
import PrivacyPage from "./PrivacyPage";
import HowItWorksPage from "./HowItWorksPage";
import HowToRemoveWatermarkPage from "./HowToRemoveWatermarkPage";
import PricingPage from "./PricingPage";
import RefundPolicyPage from "./RefundPolicyPage";
import RemoveTextFromImagePage from "./RemoveTextFromImagePage";
import RemoveTimestampFromPhotoPage from "./RemoveTimestampFromPhotoPage";
import TermsPage from "./TermsPage";

/**
 * The registry: every published route is wired to the page component that
 * renders it. PageRenderer looks the current path up here; the platform
 * builds one page per entry. A route missing here is a dead link, so the
 * build check refuses a config route with no registry entry.
 */
export const nativeRoutes: Record<
  /* authored route mount points, one per published page */
  string,
  ComponentType<{ route?: unknown; content?: unknown; config?: unknown }>
> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/how-it-works/": HowItWorksPage,
  "/how-to-remove-watermark-from-photo/": HowToRemoveWatermarkPage,
  "/pricing/": PricingPage,
  "/refund-policy/": RefundPolicyPage,
  "/remove-timestamp-from-photo/": RemoveTimestampFromPhotoPage,
  "/remove-text-from-image/": RemoveTextFromImagePage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};
