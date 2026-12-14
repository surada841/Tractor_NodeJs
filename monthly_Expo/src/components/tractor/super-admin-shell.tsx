import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  ClipboardList,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { cn } from "@/lib/utils";

const SUPER_ADMIN_NAV = [
  { to: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/super-admin/businesses", label: "Businesses", icon: Building2, exact: false },
  { to: "/super-admin/audit-logs", label: "Audit Report", icon: ClipboardList, exact: false },
  { to: "/super-admin/settings", label: "Platform Settings", icon: Settings, exact: false },
] as const;

export function SuperAdminShell({ children }: { children: ReactNode }) {
  const { platformSettings, session, sessionReady, clearSession } = useDemoStore();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session) {
      void navigate({ to: "/login" });
    } else if (session.role !== "SUPER_ADMIN") {
      toast.error("Access denied: Super Admin privileges required.");
      void navigate({ to: "/dashboard" });
    }
  }, [navigate, session, sessionReady]);

  if (!sessionReady || !session || session.role !== "SUPER_ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Crown className="size-6 animate-pulse" />
          </div>
          <p className="text-sm font-medium text-slate-300">Verifying Super Admin session...</p>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    clearSession();
    toast.info("Signed out of Super Admin Console");
    void navigate({ to: "/login" });
  };

  const isNavActive = (to: string, exact: boolean) => {
    if (exact) return pathname === to;
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  const NavLinks = ({
    onSelect,
    isCollapsed = false,
  }: {
    onSelect?: () => void;
    isCollapsed?: boolean;
  }) => (
    <nav className="space-y-1">
      {SUPER_ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = isNavActive(item.to, item.exact);
        return (
          <Link
            key={item.to}
            to={item.to}
            title={isCollapsed ? item.label : undefined}
            onClick={onSelect}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isCollapsed && "justify-center px-2",
              active
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-300 hover:bg-slate-800 hover:text-white",
            )}
          >
            <Icon className={cn("size-4 shrink-0", active ? "text-white" : "text-slate-400")} />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-800 bg-slate-950 text-white transition-all duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-800 px-3">
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2.5 pl-1">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Crown className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{platformSettings.platformName}</p>
                <p className="text-[11px] text-indigo-300">Super Admin Console</p>
              </div>
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((prev) => !prev)}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </Button>
        </div>

        {!collapsed && (
          <div className="px-3 pt-3 pb-1">
            <Badge className="w-full justify-center border-indigo-400/30 bg-indigo-500/20 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/20">
              <ShieldCheck className="mr-1 size-3.5" />
              SUPER_ADMIN
            </Badge>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          <NavLinks isCollapsed={collapsed} />
        </div>

        <div className="border-t border-slate-800 p-2.5">
          {!collapsed && (
            <div className="mb-2 rounded-lg bg-slate-900 px-3 py-2">
              <p className="truncate text-xs font-semibold text-white">
                {session.role === "SUPER_ADMIN" ? "Surada Ganesh" : session.name}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {session.role === "SUPER_ADMIN" ? "suradaganesh841@gmail.com" : session.email}
              </p>
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={handleLogout}
            title={collapsed ? "Logout" : undefined}
            className={cn(
              "w-full text-rose-300 hover:bg-rose-500/15 hover:text-rose-200",
              collapsed ? "justify-center px-2" : "justify-start",
            )}
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span className="ml-2">Logout</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile & Tablet Header */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-3 text-white sm:px-6 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-white hover:bg-slate-800 hover:text-white"
                aria-label="Open Super Admin menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-72 flex-col border-slate-800 bg-slate-950 p-0 text-white"
            >
              <SheetHeader className="border-b border-slate-800 p-4 text-left">
                <SheetTitle className="flex items-center gap-2 text-base text-white">
                  <Crown className="size-5 text-indigo-400" />
                  <span className="truncate">{platformSettings.platformName}</span>
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-3">
                <NavLinks onSelect={() => setMobileOpen(false)} />
              </div>
              <div className="border-t border-slate-800 p-4">
                <p className="text-sm font-medium text-white">
                  {session.role === "SUPER_ADMIN" ? "Surada Ganesh" : session.name}
                </p>
                <p className="mb-3 text-xs text-slate-400">
                  {session.role === "SUPER_ADMIN" ? "suradaganesh841@gmail.com" : session.email}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-slate-700 bg-slate-900 text-rose-300 hover:bg-slate-800 hover:text-rose-200"
                  onClick={handleLogout}
                >
                  <LogOut className="mr-2 size-4" />
                  Logout
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-white">
              <Crown className="size-4" />
            </div>
            <span className="truncate text-sm font-semibold">Super Admin</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Badge className="border-indigo-400/30 bg-indigo-500/20 text-[10px] text-indigo-200 hover:bg-indigo-500/20">
            SUPER_ADMIN
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-xs text-rose-300 hover:bg-slate-800 hover:text-rose-200"
            onClick={handleLogout}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={cn(
          "pb-20 transition-all duration-200 sm:pb-24 lg:pb-8",
          collapsed ? "lg:pl-[72px]" : "lg:pl-64",
        )}
      >
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile & Tablet Bottom Nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {SUPER_ADMIN_NAV.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.to, item.exact);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium sm:text-xs",
                active ? "text-indigo-600" : "text-slate-500",
              )}
            >
              <Icon className="size-4 sm:size-[18px]" />
              <span className="max-w-full truncate">
                {item.label
                  .replace("Business ", "")
                  .replace("Global ", "")
                  .replace(" Management", "")}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
