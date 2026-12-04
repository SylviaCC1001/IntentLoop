import Link from "next/link";
import { Check, ChevronDown, Columns2, FileCode2, FileText } from "lucide-react";
import { prototypeModeHref } from "@/lib/solution-review/links";
import ToolbarDisclosure from "./ToolbarDisclosure";

type Mode = "prd" | "joint" | "prototype";

export default function ReviewModeMenu({
  prdId, prototypeId, prototypeVersionId, active,
}: {
  prdId?: string | null;
  prototypeId?: string | null;
  prototypeVersionId?: string | null;
  active?: Mode;
}) {
  const items = [
    { key: "prd", label: "需求评审", icon: FileText, href: prdId && `/docs/${prdId}?mode=review` },
    { key: "joint", label: "联合评审", icon: Columns2, href: prototypeId && prototypeModeHref(prototypeId, "joint", prototypeVersionId) },
    { key: "prototype", label: "原型评审", icon: FileCode2, href: prototypeId && prototypeModeHref(prototypeId, "review", prototypeVersionId) },
  ];
  const currentLabel = items.find((item) => item.key === active)?.label;
  const triggerClassName = active
    ? "h-8 border border-border bg-card px-2.5 text-sm font-medium hover:bg-muted"
    : "h-8 bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90";

  return (
    <nav
      aria-label="评审模式"
      data-solution-review-entry={active ? undefined : "header"}
      data-review-scope-switcher={active ? "true" : undefined}
    >
      {prdId || prototypeId ? (
        <ToolbarDisclosure
          label={currentLabel ? `切换评审模式，当前为${currentLabel}` : "选择评审模式"}
          trigger={<>{currentLabel ?? "评审"} <ChevronDown size={14} className="group-open:rotate-180" /></>}
          triggerClassName={triggerClassName}
          panelClassName="w-40 p-1"
        >
          {items.map(({ key, label, icon: Icon, href }) => {
            const contents = <><Icon size={15} />{label}{key === active && <Check size={14} className="ml-auto" />}</>;
            const row = "flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm";
            return href ? (
              <Link key={key} href={href} aria-current={key === active ? "page" : undefined}
                className={`${row} hover:bg-muted focus-visible:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground`}>
                {contents}
              </Link>
            ) : (
              <span key={key} aria-disabled="true" className={`${row} text-muted-foreground opacity-50`}>{contents}</span>
            );
          })}
        </ToolbarDisclosure>
      ) : (
        <button disabled className={`inline-flex items-center gap-1.5 rounded-md opacity-50 ${triggerClassName}`}>
          评审 <ChevronDown size={14} />
        </button>
      )}
    </nav>
  );
}
