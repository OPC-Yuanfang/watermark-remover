// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // ---- chrome ----
  skipToContent: "Skip to content",
  footerUpdated: "Content last updated",
  signOut: "Sign out",
  comingSoon: "Coming soon",
  brandHome: "Watermark Remover — free browser tool",
  lastUpdated: "Last updated {date}",

  // ---- tool: input ----
  toolLabel: "Watermark remover",
  dropTitle: "Drop your photo here",
  dropOr: "or",
  dropBrowse: "Choose photo",
  dropFormats: "JPG, PNG or WebP up to 4000px — drag, choose or paste.",
  privacyLine: "Your photo never uploads.",
  fileInputLabel: "Choose a photo to clean",
  photoLoaded: "Photo loaded. Brush over the mark you want gone.",
  replacePhoto: "Choose a different photo",

  // ---- tool: primary action ----
  primaryNotReady: "Add a photo to start",
  primaryReady: "Remove the mark",
  primaryWorking: "Removing the mark…",

  // ---- tool: errors ----
  errorNoPhoto: "Add a photo to start — the tool needs a picture before it can remove a mark.",
  errorNotImage: "That file is not a photo this tool can read. Try a JPG, PNG or WebP image.",
  errorTooBig: "That photo is over {limit}. Trim it or pick a smaller file.",
  errorNoMask: "Brush over the mark first — the pink overlay shows what gets rebuilt.",
  overSizeWarning: "Photo is {w}px — over the free {cap}px export cap.",
  overSizeDownscale: "Continue at {cap}px",
  overSizePlans: "Full-size export needs a cloud plan",

  // ---- tool: brushing ----
  brushSize: "Brush size",
  brushSizePx: "{px} px",
  brushPaint: "Brush",
  brushErase: "Erase",
  eraseToggle: "Erase marks",
  paintToggle: "Back to the brush",
  undo: "Undo",
  clearMarks: "Clear marks",
  moreOptions: "More options",
  markModeLabel: "How do you want to mark it?",
  markModeManual: "Manual — I brush the mark myself",
  markModeAuto: "Auto — find the mark for me",
  autoRun: "Find the mark",
  autoFound: "Found {count} likely mark region{s} — the pink overlay shows where. Add to it or erase from it, then remove.",
  autoNone: "No obvious mark found. Brush over it yourself, then remove.",
  autoNoneResult:
    "No obvious mark found, so the photo came back unchanged. Brush over the mark and remove again.",
  editHint: "Paint over the mark — or pick Auto — then press Remove the mark.",
  loadFailed: "That sample did not load — try again, or pick another one.",
  faqHeading: "Frequently asked questions",
  maskHint: "A rough outline is enough.",
  canvasLabel: "Your photo with the brush overlay",
  brushGroupLabel: "Paint or erase the mask",
  toolFailed: "Something went wrong while rebuilding that patch — try again, or brush a slightly wider outline.",
  cancelledNote: "Cancelled — your marks are still here.",

  // ---- tool: working ----
  stageRead: "Reading the photo",
  stageMask: "Collecting the brushed area",
  stageRebuild: "Rebuilding the brushed patch",
  stageFinish: "Finishing the pass",
  cancelRun: "Cancel",
  runEstimate: "About {lo}–{hi} s on an ordinary laptop.",

  // ---- tool: result ----
  resultCaption: "Cleaned photo — drag the divider to compare.",
  before: "Before",
  after: "After",
  download: "Download clean photo",
  downloadPreparing: "Preparing your photo…",
  downloadFormat: "Format",
  dims: "{w} × {h} px",
  originalKept: "Original size kept",
  startOver: "Start over",
  nextStepBrush: "Still a trace? Brush it and remove again",
  secondPassHint: "The cleaned photo is now the working copy — brush any patch that still shows a mark.",
  cloudLine: "Busy texture under the patch — the paid cloud model handles tough marks better.",
  cloudLink: "See cloud plans",

  // ---- tool: samples ----
  samplesHeading: "Try it on a sample photo",
  samplesIntro: "Real photos with a demo mark drawn on them — one click loads one into the tool.",
  sampleLoad: "Load this photo",
  sampleLabelLogo: "Logo watermark",
  sampleLabelStamp: "Date stamp",
  sampleLabelCaption: "Text overlay",
  sampleLabelCorner: "Corner mark",
  sampleTitleLogo: "Product shots before a store listing",
  sampleTitleStamp: "Camera prints from a desk drawer",
  sampleTitleCaption: "Photographs on a light table",
  sampleTitleCorner: "Orders packed in a small studio",
  sampleAltLogo: "Product shots laid out on a wooden table with a semi-transparent demo logo drawn across them",
  sampleAltStamp: "A compact camera and printed photographs with an orange demo date stamp in the corner",
  sampleAltCaption: "Printed photographs on a light table with a demo text overlay along the bottom",
  sampleAltCorner: "A studio desk where orders are packed with a small demo corner mark in the top left",
  sampleCreditDemo: "Demo mark added by this site",

  // ---- pricing ----
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  billingGroupLabel: "Billing period",
  perMonth: "per month",
  perYear: "per year",
  thenLine: "then {price}/mo",
  billedYearly: "billed {price} yearly",
  billedMonthly: "billed monthly",
  saveLine: "Save {percent}%",
  planCtaFree: "Start free",
  planCtaPro: "Get Pro",
  planCtaStudio: "Get Studio",
  planCtaPass: "Buy a Cloud Pass",
  mostPopular: "Best value",
  unitPrice: "≈ {price} per cloud restoration",
  priceOnce: "one-time",
  planIncTool: "The full browser tool — free, no account",
  planIncBatchFree: "Processes one photo at a time",
  planIncBatchAny: "Up to {n} photos per batch",
  planIncBatchPass: "Batches of up to {n} photos",
  planIncCloudYear: "{n} cloud restorations every month, one bill a year",
  planIncCloudYearStudio: "{n} cloud restorations a month for Studio, three times Pro's 50, billed yearly",
  planIncExportFullYear: "Full-resolution exports, no size cap",
  planIncExportCapYear: "Exports up to {px}px",
  planIncVideoAny: "Video cleanup on clips, same limits as the monthly plan",
  planIncExportFullPass: "Exports at the photo's full resolution",
  mostPopularAnnual: "Best yearly value",
  planIncCloudMonth: "{n} cloud restorations a month",
  planIncCloudTotal: "{n} cloud restorations in total",
  planIncBatch: "Batch up to {n} photos at once",
  planIncExportFull: "Full-resolution exports",
  planIncExportCap: "Export up to {px}px",
  planIncVideo: "Video clips up to {s} seconds",
  planIncPassDays: "Valid {n} days, then it just ends",
  planIncNeverRenews: "Nothing renews",
  tableChecked: "Prices checked {date}.",
  tablePlanLabel: "Plan",
  pricePerMo: "/mo",
  planIntroNote: "First month for new customers",
  seePlans: "See plans",
  accountNoPlan: "Free — the browser tool, nothing to manage yet",
  renewNote: "Subscriptions renew at the listed price until you cancel. Cancel any time from your account page.",
  renewNoteLink: "Read the refund & cancellation policy",
  compareHeading: "Plans side by side",

  // ---- contact ----
  formName: "Name (optional)",
  formEmail: "Your email",
  formMessage: "Your message",
  formSend: "Send message",
  formSending: "Sending…",
  formSent: "Thanks — your message is with the site owner. Replies go to {email}.",
  formFailed: "That did not go through: {detail}",
  formRequired: "Both an email and a message, please.",

  // ---- account ----
  accountLoading: "Checking your session…",
  accountSignedOut: "The free tool needs no account. Sign-in arrives with the first paid plan — until checkout opens, this page shows what the account area will hold.",
  accountError: "Your account could not be loaded: {detail}",
  accountSessionExpired: "Your session expired. Sign in again to continue.",
  accountPlan: "Plan",
  accountCloudUsed: "Cloud restorations used this month",
  accountRenews: "Renews",
  accountInvoices: "Invoices",
  accountManage: "Manage billing",

  // ---- accessibility / misc ----
  onThisPage: "On this page",
  openTool: "Open the tool",
  navMain: "Main navigation",
  footerBlurb:
    "Remove watermarks, date stamps and text from photos right in the browser — the free tool keeps your file on your own device.",
  dismiss: "Dismiss",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
