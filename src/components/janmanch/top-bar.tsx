import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useSession } from "@/hooks/use-session";
import { useRoles } from "@/hooks/use-role";
import { can } from "@/lib/acl";
import { Button } from "@/components/ui/button";
import { LogIn, ShieldCheck, Building2, HeartHandshake } from "lucide-react";

export function TopBar({ title, right }: { title?: string; right?: ReactNode }) {
  const { user } = useSession();
  const { roles } = useRoles();
  const showAdmin = can(roles, "admin.access");
  const showGovern = can(roles, "govern.access");
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground font-bold">
            j
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">janmanch</div>
            {title && <div className="text-[11px] text-muted-foreground">{title}</div>}
          </div>
        </Link>
        <div className="flex items-center gap-2">
          {right}
          <Button asChild size="sm" variant="outline" className="h-8 gap-1 px-2 text-xs">
            <Link to="/campaigns"><HeartHandshake className="h-3.5 w-3.5" />Campaigns</Link>
          </Button>
          {showGovern && (
            <Button asChild size="sm" variant="outline" className="h-8 gap-1 px-2 text-xs">
              <Link to="/govern"><Building2 className="h-3.5 w-3.5" />Govern</Link>
            </Button>
          )}
          {showAdmin && (
            <Button asChild size="sm" variant="outline" className="h-8 gap-1 px-2 text-xs">
              <Link to="/admin"><ShieldCheck className="h-3.5 w-3.5" />Admin</Link>
            </Button>
          )}
          {!user && (
            <Button asChild size="sm" variant="default">
              <Link to="/auth"><LogIn className="mr-1 h-4 w-4" />Sign in</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
