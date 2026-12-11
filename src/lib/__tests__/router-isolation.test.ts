import { describe, expect, it, vi } from "vitest";
vi.mock("../../routeTree.gen", async () => {
  const { createRootRouteWithContext, createRoute } =
    await import("@tanstack/react-router");
  const root = createRootRouteWithContext<{
    queryClient: import("@tanstack/react-query").QueryClient;
  }>()();
  const profile = createRoute({
    getParentRoute: () => root,
    path: "/profile/$id",
    loader: ({ context, params }) =>
      context.queryClient.fetchQuery({
        queryKey: ["private"],
        queryFn: async () => params.id,
      }),
  });
  return { routeTree: root.addChildren([profile]) };
});
import { createMemoryHistory } from "@tanstack/react-router";
import { getRouter } from "../../router";
describe("request router isolation", () => {
  it("concurrently loads two request URLs without sharing private query data", async () => {
    const [alice, bob] = await Promise.all([getRouter(), getRouter()]);
    expect(alice).not.toBe(bob);
    alice.update({
      context: alice.options.context,
      history: createMemoryHistory({ initialEntries: ["/profile/alice"] }),
    });
    bob.update({
      context: bob.options.context,
      history: createMemoryHistory({ initialEntries: ["/profile/bob"] }),
    });
    await Promise.all([alice.load(), bob.load()]);
    expect(alice.options.context.queryClient.getQueryData(["private"])).toBe(
      "alice",
    );
    expect(bob.options.context.queryClient.getQueryData(["private"])).toBe(
      "bob",
    );
    expect(alice.state.location.pathname).toBe("/profile/alice");
    expect(bob.state.location.pathname).toBe("/profile/bob");
  });
});
