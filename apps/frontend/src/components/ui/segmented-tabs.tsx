import { cn } from "@/lib/cn";

export type SegmentedTab<T extends string> = { id: T; label: string };

type SegmentedTabsProps<T extends string> = {
  tabs: SegmentedTab<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
};

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0", className)}
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors",
              active
                ? "bg-primary text-white"
                : "text-ink ring-[1.5px] ring-inset ring-line hover:bg-white",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
