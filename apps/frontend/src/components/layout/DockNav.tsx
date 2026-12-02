import { NavLink } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type DockItem = {
  to: string;
  icon: LucideIcon;
  label: string;
  /** Rota exata (sem casar sub-rotas) */
  end?: boolean;
  badge?: number;
};

/** Menu flutuante em pílula, madeira escura com a aba ativa em dourado. */
export function DockNav({ items, wide = false }: { items: DockItem[]; wide?: boolean }) {
  return (
    <nav
      aria-label="Principal"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]"
    >
      <div
        className={cn(
          "pointer-events-auto mx-auto flex max-w-mobile items-stretch gap-1 rounded-[28px] bg-wood-dark p-1.5 shadow-dock",
          wide && "lg:max-w-xl",
        )}
      >
        {items.map(({ to, icon: Icon, label, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] px-0.5 text-[10px] font-semibold leading-tight tracking-tight transition-colors min-[380px]:text-[11px]",
                isActive ? "bg-accent text-wood-dark" : "text-[#F3E9DF]/80 hover:text-white",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 2} aria-hidden />
                  {badge != null && badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-wood-dark ring-2 ring-wood-dark">
                      {badge > 9 ? "9+" : badge}
                      <span className="sr-only"> pendentes</span>
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
