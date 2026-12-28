import { useEffect, useRef, useState, type ReactNode } from "react";

export function MiniTooltip({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const handleEnter = () => {
    clearTimer();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setOpen(true);
    }, 500);
  };

  const handleLeave = () => {
    clearTimer();
    setOpen(false);
  };

  useEffect(() => clearTimer, []);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onMouseDown={handleLeave}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute right-0 top-full z-[80] mt-2 block w-max max-w-[240px] rounded-lg border border-border bg-popover px-2.5 py-1.5 text-center text-[11.5px] leading-snug text-popover-foreground shadow-pop"
        >
          <span className="block font-medium text-foreground">{label}</span>
          {hint && (
            <span className="mt-0.5 block text-muted-foreground">{hint}</span>
          )}
        </span>
      )}
    </span>
  );
}
