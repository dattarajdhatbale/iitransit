import { BackArrow } from "./icons";
import { cn } from "../utils/cn";

// Back button used on every sub-page.
export function BackButton({ onClick, dark }: { onClick: () => void; dark: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back"
      className={cn(
        "mb-8 inline-flex w-fit items-center justify-center rounded-xl p-3 text-xl font-medium shadow-md transition-all duration-300",
        dark
          ? "bg-[#1A2540] text-[#F8FAFC] border border-[rgba(255,255,255,0.08)] hover:bg-[#1E2D4A] hover:border-[rgba(139,92,246,0.3)]"
          : "bg-[#a8deef] text-[#1f3145] hover:bg-[#96d5ea]",
      )}
    >
      <BackArrow />
    </button>
  );
}
