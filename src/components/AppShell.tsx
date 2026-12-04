"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronsUpDown,
  FolderKanban,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Trello,
} from "lucide-react";
import type { User } from "@/lib/db/schema";
import {
  canManageUsers,
  normalizeUserRole,
  roleLabels,
} from "@/lib/auth/permissions";
import ProductLogo from "@/components/ProductLogo";
import type { TenantId } from "@/lib/tenants";

export default function AppShell({
  user,
  tenant,
  children,
}: {
  user: User;
  tenant: { id: TenantId; name: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const accountRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function dismissAccount(event: PointerEvent) {
      const account = accountRef.current;
      if (account?.open && !account.contains(event.target as Node)) account.open = false;
    }
    document.addEventListener("pointerdown", dismissAccount);
    return () => document.removeEventListener("pointerdown", dismissAccount);
  }, []);

  const normalizedRole = normalizeUserRole(user.role);
  const roleLabel = roleLabels[normalizedRole];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { href: "/projects", label: "需求方案", icon: FolderKanban },
    { href: "/board", label: "评审看板", icon: Trello },
    ...(canManageUsers(user)
      ? [{ href: "/permissions", label: "权限管理", icon: ShieldCheck }]
      : []),
  ];

  return (
    <div data-tenant-id={tenant.id} className="flex min-h-screen flex-col bg-background has-[[data-prototype-sandbox-mode=preview]]:h-dvh has-[[data-prototype-sandbox-mode=preview]]:min-h-0 md:flex-row">
      {/* 侧栏 */}
      <aside
        data-app-sidebar-collapsible="true"
        data-app-sidebar-state={collapsed ? "collapsed" : "expanded"}
        className={`relative z-30 grid w-full shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border bg-card md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:items-stretch md:self-start md:border-b-0 md:border-r ${
          collapsed ? "md:w-14" : "md:w-48"
        }`}
      >
        <div className="min-w-0 px-3 py-2.5 md:border-b md:border-border md:py-3">
          <div className={`flex items-center justify-between gap-1 ${collapsed ? "md:flex-col" : ""}`}>
            <Link
              href="/projects"
              className={`flex min-w-0 items-center gap-2 ${
                collapsed ? "md:justify-center" : ""
              }`}
              title="IntentLoop"
            >
              <ProductLogo wordmarkClassName={collapsed ? "md:hidden" : undefined} />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
              aria-label={collapsed ? "展开导航" : "收起导航"}
              title={collapsed ? "展开导航" : "收起导航"}
            >
              {collapsed ? (
                <PanelLeftOpen size={16} />
              ) : (
                <PanelLeftClose size={16} />
              )}
            </button>
          </div>
          <div title={tenant.name} className={`mt-2 truncate text-xs text-muted-foreground ${collapsed ? "md:hidden" : ""}`}>
            {tenant.name}
          </div>
        </div>

        <nav aria-label="主导航" className="col-span-2 row-start-2 flex gap-1 overflow-auto border-t border-border px-2 py-1 md:block md:flex-1 md:border-t-0 md:py-3">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/") ||
              (item.href === "/projects" && (pathname.startsWith("/solutions/") || pathname.startsWith("/docs/")));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm md:mb-1 md:flex-none ${
                  collapsed ? "md:justify-center md:px-2" : "md:justify-start"
                } ${
                  active
                    ? "bg-accent text-primary font-medium"
                    : "hover:bg-muted"
                }`}
              >
                <Icon size={16} className="shrink-0" />
                <span className={`truncate ${collapsed ? "md:hidden" : ""}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="col-start-2 row-start-1 px-2 md:border-t md:border-border md:py-2">
          <details
            ref={accountRef}
            className="relative"
            onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
          >
            <summary
              aria-label={`账户菜单，${user.displayName}，${roleLabel}`}
              title={`${user.displayName} · ${roleLabel}`}
              className={`flex cursor-pointer list-none items-center gap-2 rounded-lg p-1 text-left hover:bg-muted [&::-webkit-details-marker]:hidden ${collapsed ? "md:justify-center" : ""}`}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium text-white"
                style={{ background: user.avatarColor }}
              >
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className={`hidden min-w-0 flex-1 ${collapsed ? "" : "md:block"}`}>
                <span className="block truncate text-sm font-medium">{user.displayName}</span>
                <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
              </span>
              <ChevronsUpDown size={14} className={`hidden text-muted-foreground ${collapsed ? "" : "md:block"}`} />
            </summary>
            <div className="absolute right-0 top-full z-40 mt-1 w-44 rounded-lg border border-border bg-popover p-1 shadow-lg md:bottom-full md:left-0 md:top-auto md:mb-2">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <LogOut size={14} />
                登出 / 切换空间
              </button>
            </div>
          </details>
        </div>
      </aside>

      {/* 主内容 */}
      <main className="min-h-0 min-w-0 flex-1 overflow-x-clip">{children}</main>
    </div>
  );
}
