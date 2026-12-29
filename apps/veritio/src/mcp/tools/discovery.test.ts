import { describe, expect, it, vi } from "vitest";
import { searchStudies } from "../../services/cross-study-search-service";
import { TOOLS } from "../registry";

vi.mock("../../services/cross-study-search-service", () => ({ searchStudies: vi.fn() }));
vi.mock("./_shared", async (original) => ({
  ...(await original<typeof import("./_shared")>()),
  resolveOrganizationId: async () => "org-1",
}));

describe("search", () => {
  it("returns what the search found, and passes the filters on", async () => {
    const study = { id: "s1", title: "How people pay", study_type: "ai_interview", status: "active", project_id: "p1" };
    vi.mocked(searchStudies).mockResolvedValue({ data: { results: [study], total: 1, has_more: false }, error: null } as never);

    const tool = TOOLS.find(({ name }) => name === "search")!;
    const found = await tool.handler({ query: "pay", study_type: "ai_interview", limit: 20 }, { supabase: {}, userId: "u1" } as never);

    expect(found).toEqual({
      organization_id: "org-1",
      count: 1,
      studies: [{ study_id: "s1", title: "How people pay", study_type: "ai_interview", status: "active", project_id: "p1" }],
    });
    expect(vi.mocked(searchStudies).mock.calls[0][3]).toEqual({ query: "pay", study_types: ["ai_interview"] });
  });
});

describe("fetch resource input", () => {
  it("accepts an organization id for multi-workspace capability discovery", () => {
    const fetchResource = TOOLS.find((tool) => tool.name === "fetch");
    expect(fetchResource).toBeDefined();
    const schema = fetchResource!.inputSchema as unknown as {
      safeParse(value: unknown): { success: boolean };
    };
    const parsed = schema.safeParse({
      id: "self",
      organization_id: "11111111-1111-4111-8111-111111111111",
    });
    expect(parsed.success).toBe(true);
  });
});
