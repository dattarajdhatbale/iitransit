// ─────────────────────────────────────────────────────────────────────────────
// src/components/Pager.tsx
//
// Page numbers for long lists: ‹ 1 2 3 › . Shows every page when there are few, otherwise the
// first, last and the pages around the current one. Hidden when everything fits on one page.
// ─────────────────────────────────────────────────────────────────────────────

import { ChevronLeftIcon, ChevronRightIcon } from "./ixIcons";
import { pageWindow } from "../utils/pageWindow";

export function Pager({
  current,
  total,
  onChange,
}: {
  current: number;
  total: number;
  onChange: (page: number) => void;
}) {
  if (total <= 1) return null;
  return (
    <nav className="ix-pager" aria-label="Pages">
      <button type="button" aria-label="Previous page" disabled={current <= 1} onClick={() => onChange(current - 1)}>
        <ChevronLeftIcon />
      </button>
      {pageWindow(current, total).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="ix-pager__gap" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-label={`Page ${p}`}
            aria-current={p === current ? "page" : undefined}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" aria-label="Next page" disabled={current >= total} onClick={() => onChange(current + 1)}>
        <ChevronRightIcon />
      </button>
    </nav>
  );
}
