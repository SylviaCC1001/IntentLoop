"use client";

import { useEffect, useLayoutEffect, useRef, useState, ReactNode } from "react";
import { MoreHorizontal, Loader2, AlertTriangle } from "lucide-react";
import ClientPortal from "./ClientPortal";

export type ActionItem = {
  key: string;
  label: string;
  icon?: ReactNode;
  onSelect?: () => void | Promise<void>;
  href?: string;
  download?: boolean;
  danger?: boolean;
  confirmTitle?: string;
  confirmDescription?: string;
  confirmLabel?: string;
};

type ActionsMenuProps = {
  items: ActionItem[];
  ariaLabel?: string;
  className?: string;
};

export default function ActionsMenu({
  items,
  ariaLabel = "更多操作",
  className,
}: ActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<ActionItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = buttonRef.current;
    if (!menu || !button) return;
    const viewport = window.visualViewport;
    const position = () => {
      const anchor = button.getBoundingClientRect();
      const margin = 8;
      const gap = 6;
      const left = (viewport?.offsetLeft ?? 0) + margin;
      const top = (viewport?.offsetTop ?? 0) + margin;
      const width = Math.max(0, (viewport?.width ?? document.documentElement.clientWidth) - 2 * margin);
      const height = Math.max(0, (viewport?.height ?? document.documentElement.clientHeight) - 2 * margin);
      menu.style.maxWidth = `${width}px`;

      const below = Math.max(0, top + height - anchor.bottom - gap);
      const above = Math.max(0, anchor.top - gap - top);
      const naturalHeight = menu.scrollHeight + menu.offsetHeight - menu.clientHeight;
      const openAbove = below < naturalHeight && above > below;
      menu.style.maxHeight = `${Math.min(height, openAbove ? above : below)}px`;
      const box = menu.getBoundingClientRect();
      const y = openAbove ? anchor.top - gap - box.height : anchor.bottom + gap;
      menu.style.top = `${Math.max(top, Math.min(y, top + height - box.height))}px`;
      menu.style.left = `${Math.max(left, Math.min(anchor.right - box.width, left + width - box.width))}px`;
      menu.style.visibility = "visible";
    };

    position();
    const observer = new ResizeObserver(position);
    observer.observe(button);
    observer.observe(menu);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    viewport?.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      viewport?.removeEventListener("resize", position);
    };
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    function handleClickOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !menu?.contains(target)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menu]);

  async function runItem(item: ActionItem) {
    if (item.danger) {
      setConfirm(item);
      setOpen(false);
      return;
    }
    setOpen(false);
    await item.onSelect?.();
  }

  async function runConfirmed() {
    if (!confirm?.onSelect) return;
    setLoading(true);
    try {
      await confirm.onSelect();
      setConfirm(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div ref={containerRef} className={`relative ${className ?? ""}`}>
        <button
          ref={buttonRef}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen((value) => !value);
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <MoreHorizontal size={16} />
        </button>
      </div>

      {open && (
        <ClientPortal>
          <div
            ref={setMenu}
            role="menu"
            className="invisible fixed z-50 w-44 overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 shadow-elev-3"
            onClick={(event) => event.stopPropagation()}
          >
            {items.map((item) => {
              const className = `flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                item.danger
                  ? "text-destructive hover:bg-destructive/10"
                  : "hover:bg-muted"
              }`;
              if (item.href) {
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    download={item.download}
                    role="menuitem"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpen(false);
                    }}
                    className={className}
                  >
                    {item.icon}
                    {item.label}
                  </a>
                );
              }

              return (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    runItem(item);
                  }}
                  className={className}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </div>
        </ClientPortal>
      )}

      {confirm && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={(event) => {
              event.stopPropagation();
              if (!loading) setConfirm(null);
            }}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-elev-3"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start gap-4 p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
                  <AlertTriangle size={20} className="text-destructive" />
                </div>
                <div className="flex-1">
                  <h2 className="text-base font-semibold">
                    {confirm.confirmTitle ?? "确认删除"}
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {confirm.confirmDescription ?? "此操作不可撤销。"}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-border bg-muted/30 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  disabled={loading}
                  className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={runConfirmed}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {loading && <Loader2 size={14} className="animate-spin" />}
                  {confirm.confirmLabel ?? "删除"}
                </button>
              </div>
            </div>
          </div>
        </ClientPortal>
      )}
    </>
  );
}
