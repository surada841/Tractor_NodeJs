import { Outlet, createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/tractor/app-shell";

export const Route = createFileRoute("/_app")({
  component: ProtectedLayout,
});

function ProtectedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
