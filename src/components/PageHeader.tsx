// ─────────────────────────────────────────────────────────────────────────────
// src/components/PageHeader.tsx
//
// The header of every sub-page: a round back button and the page title, with an optional
// control on the right (e.g. Refresh).
// ─────────────────────────────────────────────────────────────────────────────

import type { ReactNode } from "react";
import { BackIcon } from "./ixIcons";

export function PageHeader({
  title,
  onBack,
  backLabel = "Back to home",
  right,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  right?: ReactNode;
}) {
  return (
    <div className="ix-pagehead">
      <button type="button" className="ix-roundbtn" aria-label={backLabel} onClick={onBack}>
        <BackIcon />
      </button>
      <h1>{title}</h1>
      {right}
    </div>
  );
}
