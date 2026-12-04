"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function ToolbarDisclosure({
  label, trigger, triggerClassName, panelClassName, children,
}: {
  label: string;
  trigger: ReactNode;
  triggerClassName: string;
  panelClassName: string;
  children: ReactNode;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const details = detailsRef.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false;
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  return (
    <details
      ref={detailsRef}
      className="group shrink-0 sm:relative"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          triggerRef.current?.focus();
        }
      }}
    >
      <summary
        ref={triggerRef}
        aria-label={label}
        title={label}
        className={`inline-flex cursor-pointer list-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden ${triggerClassName}`}
      >
        {trigger}
      </summary>
      <div
        className={`absolute right-0 top-full z-40 mt-1.5 max-h-[70dvh] overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-elev-3 ${panelClassName}`}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a") && detailsRef.current) {
            detailsRef.current.open = false;
          }
        }}
      >
        {children}
      </div>
    </details>
  );
}
