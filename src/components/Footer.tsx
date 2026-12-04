// ─────────────────────────────────────────────────────────────────────────────
// src/components/Footer.tsx
//
// The footer: Send feedback · LinkedIn. Shown on Home only; the other pages are just the page.
// ─────────────────────────────────────────────────────────────────────────────

import { FeedbackIcon, LinkedInIcon } from "./ixIcons";

const FEEDBACK_URL = "https://forms.gle/tfoRdKjGRmBJkwSM9";
const LINKEDIN_URL = "https://www.linkedin.com/in/dattarajdhatbale/";

export function Footer() {
  return (
    <footer className="ix-footer">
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
