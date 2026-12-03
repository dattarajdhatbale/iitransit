// ─────────────────────────────────────────────────────────────────────────────
// src/components/Footer.tsx
//
// The footer: Send feedback · LinkedIn. Always on Home; `wideOnly` shows it on wide screens only
// (the other pages, where phones show just the page itself).
// ─────────────────────────────────────────────────────────────────────────────

import { cn } from "../utils/cn";
import { FeedbackIcon, LinkedInIcon } from "./ixIcons";

const FEEDBACK_URL = "https://forms.gle/tfoRdKjGRmBJkwSM9";
const LINKEDIN_URL = "https://www.linkedin.com/in/dattarajdhatbale/";

export function Footer({ wideOnly = false }: { wideOnly?: boolean }) {
  return (
    <footer className={cn("ix-footer", wideOnly && "ix-footer--wide")}>
      <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
        <FeedbackIcon size={16} />
        Send feedback
      </a>
      <span aria-hidden="true">·</span>
      <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" title="The creator on LinkedIn">
        <LinkedInIcon size={16} />
        LinkedIn
      </a>
    </footer>
  );
}
