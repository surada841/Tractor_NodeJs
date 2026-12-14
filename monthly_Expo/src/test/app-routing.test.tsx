import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/dashboard",
    "/login",
    "/bookings",
    "/verify/GAN20261212L03T000125",
    "/customers",
    "/customers/cus-1",
    "/expenses",
    "/reports",
    "/master-data",
    "/subscription",
    "/audit-logs",
    "/settings",
    "/super-admin/dashboard",
    "/super-admin/businesses",
    "/super-admin/businesses/biz-1",
    "/super-admin/audit-logs",
    "/super-admin/settings",
  ])("matches a route for %s instead of falling back to not found", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it.each([
    "/super-admin/master-data",
    "/super-admin/users",
    "/super-admin/subscriptions",
    "/super-admin/analytics",
    "/super-admin/reports",
    "/receipts",
  ])("does not expose removed route %s", (removedPath) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(removedPath);
    const last = matches.at(-1);

    expect(last?.routeId).not.toBe(removedPath);
  });
});
