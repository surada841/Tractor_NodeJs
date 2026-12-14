import { createFileRoute } from "@tanstack/react-router";

import { DashboardPage } from "./dashboard";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [{ title: "Dashboard — Tractor Management" }],
  }),
  component: DashboardPage,
});
