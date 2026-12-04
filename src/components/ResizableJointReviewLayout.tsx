"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

const STORAGE_KEY = "intentloop-joint-prd-width";
const DEFAULT_WIDTH = 380;
const MIN_WIDTH = 280;
const MAX_WIDTH = 680;

type ResizableJointReviewLayoutProps = {
  prd: ReactNode;
  children: ReactNode;
};

function clampWidth(value: number) {
  return Math.min(Math.max(value, MIN_WIDTH), MAX_WIDTH);
}

export default function ResizableJointReviewLayout({
  prd,
  children,
}: ResizableJointReviewLayoutProps) {
  const [prdWidth, setPrdWidth] = useState(DEFAULT_WIDTH);
  const dragStartRef = useRef<{ x: number; width: number } | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && Number.isFinite(Number(saved))) {
      setPrdWidth(clampWidth(Number(saved)));
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, String(prdWidth));
  }, [prdWidth]);

  function resetWidth() {
    setPrdWidth(DEFAULT_WIDTH);
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>) {
    dragStartRef.current = { x: event.clientX, width: prdWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const start = dragStartRef.current;
    if (!start) return;
    setPrdWidth(clampWidth(start.width + event.clientX - start.x));
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    dragStartRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }

  function handleSeparatorKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setPrdWidth((value) => clampWidth(value - 24));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setPrdWidth((value) => clampWidth(value + 24));
    } else if (event.key === "Home") {
      event.preventDefault();
      setPrdWidth(MIN_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      setPrdWidth(MAX_WIDTH);
    } else if (event.key === "Enter") {
      event.preventDefault();
      resetWidth();
    }
  }

  return (
    <div
      data-joint-review-resizable="true"
      data-joint-prd-width={prdWidth}
      className="grid min-w-0 gap-y-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[var(--prd-width)_12px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
      style={{ "--prd-width": `${prdWidth}px` } as CSSProperties}
    >
      <aside className="min-h-0 min-w-0">
        {prd ?? (
          <section className="rounded-lg border border-border bg-card p-4 lg:h-full">
            <h2 className="text-sm font-medium">PRD 对照</h2>
            <p className="mt-2 text-sm text-muted-foreground">当前需求方案下还没有 PRD 文档。</p>
          </section>
        )}
      </aside>

      <button
        type="button"
        role="separator"
        aria-label="调整 PRD 对照宽度"
        aria-orientation="vertical"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={prdWidth}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={resetWidth}
        onKeyDown={handleSeparatorKeyDown}
        className="group hidden cursor-col-resize touch-none items-stretch justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary lg:flex"
      >
        <span className="my-2 w-px rounded-full bg-border group-hover:bg-primary group-focus-visible:bg-primary" />
      </button>

      <div className="min-h-0 min-w-0 lg:pl-3">{children}</div>
    </div>
  );
}
