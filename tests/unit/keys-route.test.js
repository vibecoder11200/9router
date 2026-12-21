// GET /api/keys route smoke: pins the dashboard key-listing contract after
// the v0.6.98 per-key-limit merge. The meter must attribute spend through the
// server-side keyHash (never the masked display key) and the response must
// never leak keyHash (S7). Born from a code-review find: the merged route
// returned 500 on every GET (undefined `plainKeys`) and nothing noticed,
// because no test invoked the route at all.
import { describe, it, expect, beforeEach, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getApiKeys: vi.fn(),
  createApiKey: vi.fn(),
  getApiKeyHashNameMap: vi.fn(),
  getApiKeyPeriodUsage: vi.fn(),
  getConsistentMachineId: vi.fn(),
}));

vi.mock("@/lib/localDb", () => ({
  getApiKeys: mocks.getApiKeys,
  createApiKey: mocks.createApiKey,
  getApiKeyHashNameMap: mocks.getApiKeyHashNameMap,
}));
vi.mock("@/lib/db/index.js", () => ({ getApiKeyPeriodUsage: mocks.getApiKeyPeriodUsage }));
vi.mock("@/shared/utils/machineId", () => ({ getConsistentMachineId: mocks.getConsistentMachineId }));
vi.mock("@/shared/utils/keyLimits.js", () => ({
  keyLimitStatus: vi.fn(() => ({ blocked: false, used: 0, resetsAt: null })),
  validateKeyLimitInput: vi.fn(() => ({ ok: true, value: null })),
}));
vi.mock("next/server", () => ({
  NextResponse: {
    json(body, init = {}) {
      return new Response(JSON.stringify(body), {
        status: init.status || 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  },
}));

const KEY_HASH = "deadbeef".repeat(8);

describe("GET /api/keys (dashboard key listing)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getApiKeyHashNameMap.mockResolvedValue(new Map([[KEY_HASH, { id: "k1", name: "runner" }]]));
    mocks.getApiKeyPeriodUsage.mockResolvedValue({ used: 0 });
  });

  it("lists keys with a 200 and computes needsRekey (regression: v0.6.98 shipped a 500 here)", async () => {
    mocks.getApiKeys.mockResolvedValue([
      { id: "k1", key: "sk-••••", name: "runner", needsRekey: true, limit: { type: "usd", value: 5, reset: "monthly" } },
      { id: "k2", key: "sk-abcd-••••", name: "dev", needsRekey: false },
    ]);
    const { GET } = await import("../../src/app/api/keys/route.js");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.keys).toHaveLength(2);
    expect(body.needsRekey).toBe(true);
  });

  it("meters a limited key through its row hash, not the masked display key", async () => {
    mocks.getApiKeys.mockResolvedValue([
      { id: "k1", key: "sk-••••masked", name: "runner", limit: { type: "usd", value: 5, reset: "monthly" } },
    ]);
    const { GET } = await import("../../src/app/api/keys/route.js");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(mocks.getApiKeyPeriodUsage).toHaveBeenCalledWith("sk-••••masked", "monthly", undefined, KEY_HASH);
    // The hash map is server-side only — neither its key nor a keyHash field
    // ever rides the response (S7).
    const text = await res.text();
    expect(text).not.toContain("keyHash");
    expect(text).not.toContain(KEY_HASH);
  });

  it("passes no keyHash for keys missing from the hash map (meter reads 0, stays observable)", async () => {
    mocks.getApiKeys.mockResolvedValue([
      { id: "kX", key: "sk-••••orphan", name: "orphan", limit: { type: "usd", value: 5, reset: "monthly" } },
    ]);
    const { GET } = await import("../../src/app/api/keys/route.js");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(mocks.getApiKeyPeriodUsage).toHaveBeenCalledWith("sk-••••orphan", "monthly", undefined, null);
  });
});
