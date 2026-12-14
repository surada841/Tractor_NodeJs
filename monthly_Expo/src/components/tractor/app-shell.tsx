import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  EyeOff,
  Fuel,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Tractor,
  Truck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getAllowedOwnerModules, useDemoStore } from "@/lib/tractor/demo-store";
import type { OwnerModuleKey } from "@/lib/tractor/types";
import { cn } from "@/lib/utils";

const NAV_ITEMS: Array<{
  key: OwnerModuleKey;
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact: boolean;
}> = [
  { key: "dashboard", to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { key: "bookings", to: "/bookings", label: "Load Bookings", icon: Truck, exact: false },
  { key: "customers", to: "/customers", label: "Customers", icon: Users, exact: false },
  { key: "expenses", to: "/expenses", label: "Expenses", icon: Fuel, exact: false },
  { key: "reports", to: "/reports", label: "Monthly Reports", icon: BarChart3, exact: false },
  { key: "master-data", to: "/master-data", label: "Master Data", icon: Layers, exact: false },
  { key: "subscription", to: "/subscription", label: "Subscription", icon: CreditCard, exact: false },
  { key: "audit-logs", to: "/audit-logs", label: "Audit Report", icon: ClipboardList, exact: false },
  { key: "settings", to: "/settings", label: "Settings", icon: Settings, exact: false },
];

const MOBILE_BOTTOM_KEYS: OwnerModuleKey[] = ["dashboard", "bookings", "customers", "master-data"];

function resolveModuleKeyForPath(pathname: string): OwnerModuleKey | null {
  if (pathname === "/" || pathname.startsWith("/dashboard")) return "dashboard";
  if (pathname.startsWith("/bookings")) return "bookings";
  if (pathname.startsWith("/customers")) return "customers";
  if (pathname.startsWith("/expenses")) return "expenses";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/master-data")) return "master-data";
  if (pathname.startsWith("/subscription")) return "subscription";
  if (pathname.startsWith("/audit-logs")) return "audit-logs";
  if (pathname.startsWith("/settings")) return "settings";
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data, platformSettings, session, sessionReady, clearSession } = useDemoStore();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const allowedModules = useMemo(
    () => getAllowedOwnerModules(platformSettings),
    [platformSettings],
  );
  const allowedSet = useMemo(() => new Set(allowedModules), [allowedModules]);
  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => allowedSet.has(item.key)),
    [allowedSet],
  );
  const mobileBottomItems = useMemo(
    () =>
      MOBILE_BOTTOM_KEYS.map((key) => visibleNavItems.find((item) => item.key === key)).filter(
        (item): item is (typeof NAV_ITEMS)[number] => Boolean(item),
      ),
    [visibleNavItems],
  );
  const currentModuleKey = resolveModuleKeyForPath(pathname);
  const isRouteBlocked = currentModuleKey !== null && !allowedSet.has(currentModuleKey);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session) {
      void navigate({ to: "/login" });
    } else if (session.role === "SUPER_ADMIN") {
      void navigate({ to: "/super-admin/dashboard" });
    } else if (isRouteBlocked && visibleNavItems[0]) {
      void navigate({ to: visibleNavItems[0].to });
    }
  }, [isRouteBlocked, navigate, session, sessionReady, visibleNavItems]);

  if (!sessionReady || !session || session.role !== "BUSINESS_OWNER") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
            <Tractor className="size-6 animate-pulse" />
          </div>
          <p className="text-sm font-medium text-slate-600">Loading business workspace...</p>
        </div>
      </div>
    );
  }

  const handleSignOut = () => {
    clearSession();
    toast.info("Signed out");
    void navigate({ to: "/login" });
  };

  const isNavActive = (to: string, exact: boolean) => {
    if (exact) return pathname === to || pathname === "/";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  const initials = session.name
    .split(" ")
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const NavLinks = ({ onSelect }: { onSelect?: () => void }) => (
    <nav className="space-y-1">
      {visibleNavItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
          All modules hidden by Super Admin
        </div>
      ) : (
        visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.to, item.exact);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onSelect}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-amber-500/15 text-amber-900 dark:text-amber-200"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className={cn("size-4 shrink-0", active ? "text-amber-600" : "text-slate-400")} />
              <span>{item.label}</span>
            </Link>
          );
        })
      )}
    </nav>
  );

  // Business Owners NEVER see Super Admin navigation or other owner accounts inside this shell
  const AccountMenuItems = () => (
    <>
      {allowedSet.has("settings") && (
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings className="mr-2 size-4" />
            Business Settings
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={handleSignOut} className="text-rose-600 focus:text-rose-600">
        <LogOut className="mr-2 size-4" />
        Sign out
      </DropdownMenuItem>
    </>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50/80 text-slate-900">
      {/* Laptop / Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white shadow-sm">
            <Tractor className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {data.settings.businessName}
            </p>
            <p className="text-[11px] text-slate-500">Business Owner Workspace</p>
          </div>
        </div>

        <div className="px-4 pt-3 pb-1">
          <Badge className="w-full justify-center border-amber-200 bg-amber-50 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50">
            BUSINESS_OWNER
          </Badge>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          <NavLinks />
        </div>

        <div className="border-t border-slate-100 p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-slate-100"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{session.name}</p>
                  <p className="truncate text-xs text-slate-500">{session.roleLabel}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <AccountMenuItems />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Mobile & Tablet Top Header */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-6 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col p-0">
              <SheetHeader className="border-b border-slate-100 p-4 text-left">
                <SheetTitle className="flex items-center gap-2 text-base">
                  <Tractor className="size-5 shrink-0 text-amber-600" />
                  <span className="truncate">{data.settings.businessName}</span>
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-3">
                <NavLinks onSelect={() => setMobileOpen(false)} />
              </div>
              <div className="border-t border-slate-100 p-4">
                <div className="mb-3">
                  <p className="text-sm font-medium text-slate-900">{session.name}</p>
                  <p className="text-xs text-slate-500">
                    {session.roleLabel} • {session.mobile}
                  </p>
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={handleSignOut}>
                  <LogOut className="mr-2 size-4" />
                  Sign out
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-500 text-white">
              <Tractor className="size-4" />
            </div>
            <span className="truncate text-sm font-semibold">{data.settings.businessName}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Badge className="hidden border-amber-200 bg-amber-50 text-[11px] text-amber-800 hover:bg-amber-50 sm:inline-flex">
            Business Owner
          </Badge>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 hover:text-white"
                aria-label="Account menu"
              >
                {initials}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <AccountMenuItems />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-20 sm:pb-24 lg:pb-8 lg:pl-64">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
          {visibleNavItems.length === 0 || isRouteBlocked ? (
            <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <EyeOff className="size-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                {visibleNavItems.length === 0
                  ? "No Modules Enabled"
                  : "Module Access Restricted"}
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                {visibleNavItems.length === 0
                  ? "All Tractor Owner modules are currently hidden by Super Admin. Please contact your platform administrator to grant module access."
                  : "This module is hidden for your business account. Use the menu to open an enabled module."}
              </p>
            </div>
          ) : (
            children
          )}
        </div>
      </main>

      {/* Mobile & Tablet Bottom Nav */}
      {mobileBottomItems.length > 0 && (
        <nav
          style={{
            gridTemplateColumns: `repeat(${mobileBottomItems.length}, minmax(0, 1fr))`,
          }}
          className="no-print fixed inset-x-0 bottom-0 z-20 grid border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to, item.exact);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium sm:text-xs",
                  active ? "text-amber-600" : "text-slate-500",
                )}
              >
                <Icon className="size-4 sm:size-[18px]" />
                <span className="max-w-full truncate">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
