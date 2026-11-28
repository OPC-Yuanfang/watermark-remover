"use client";

import { useState, type ReactNode } from "react";

// The pricing page's billing toggle. Both card groups are server-rendered and
// passed in, so both sets stay in the page's HTML; the toggle only decides
// which one is visible. It opens on monthly, the pricing contract's default.
export default function BillingSwitch({
  monthlyLabel,
  yearlyLabel,
  groupLabel,
  monthly,
  yearly,
}: {
  monthlyLabel: string;
  yearlyLabel: string;
  groupLabel: string;
  monthly: ReactNode;
  yearly: ReactNode;
}) {
  const [showYearly, setShowYearly] = useState(false);
  return (
    <>
      <div className="billing-toggle" role="group" aria-label={groupLabel}>
        <button type="button" aria-pressed={!showYearly} onClick={() => setShowYearly(false)}>
          {monthlyLabel}
        </button>
        <button type="button" aria-pressed={showYearly} onClick={() => setShowYearly(true)}>
          {yearlyLabel}
        </button>
      </div>
      <div hidden={showYearly}>{monthly}</div>
      <div hidden={!showYearly}>{yearly}</div>
    </>
  );
}
