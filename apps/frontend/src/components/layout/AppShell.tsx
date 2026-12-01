import type { ReactNode } from "react";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  children: ReactNode;
  showNav?: boolean;
  showHeader?: boolean;
}

export function AppShell({ children, showNav = true, showHeader = true }: AppShellProps) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-mobile bg-background sm:max-w-xl lg:max-w-2xl">
      {showHeader && <Header />}
      <main className={showNav ? "px-4 pb-32 sm:px-6" : "px-4 pb-8 sm:px-6"}>{children}</main>
      {showNav && <BottomNav />}
    </div>
  );
}
