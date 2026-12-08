import type { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { TopBar } from "./top-bar";

export function PageShell({
  children,
  title,
  showTop = true,
  showBottom = true,
  right,
}: {
  children: ReactNode;
  title?: string;
  showTop?: boolean;
  showBottom?: boolean;
  right?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      {showTop && <TopBar title={title} right={right} />}
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-4">{children}</main>
      {showBottom && <BottomNav />}
    </div>
  );
}
