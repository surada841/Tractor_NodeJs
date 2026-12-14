import { Outlet, createFileRoute } from "@tanstack/react-router";

import { SuperAdminShell } from "@/components/tractor/super-admin-shell";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
});

function SuperAdminLayout() {
  return (
    <SuperAdminShell>
      <Outlet />
    </SuperAdminShell>
  );
}
