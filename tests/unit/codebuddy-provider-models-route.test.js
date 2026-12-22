import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ connection: null }));
vi.mock("@/lib/localDb", () => ({
  getProviderConnections: async () => [db.connection],
  getCombos: async () => [],
  getCustomModels: async () => [],
  getModelAliases: async () => ({}),
}));
vi.mock("@/lib/disabledModelsDb", () => ({ getDisabledModels: async () => ({}) }));
vi.mock("@/models", () => ({
  getProviderConnectionById: async (id) => (id === db.connection?.id ? db.connection : null),
}));

// The dashboard route delegates to model-catalog discovery (upstream's cache
// layer serves provider-level listings), so this suite asserts the discovery
// entry the route consumes rather than a route-level live fetch.
const { discoverConnectionModels } = await import("../../src/lib/modelCatalog/discovery.js");
const { clearCodeBuddyModelCache } = await import("../../open-sse/services/codebuddyModels.js");
const { setProviderCapsSource } = await import("../../open-sse/providers/capabilities.js");
const { setProviderThinkingLevelsSource } = await import("../../open-sse/providers/thinkingLevels.js");
const { LIVE_CATALOG_PROVIDERS } = await import("../../src/shared/utils/selectableModels.js");

const liveModels = [{
  id: "minimax-m4",
  name: "MiniMax-M4",
  maxInputTokens: 1200000,
  maxOutputTokens: 222000,
  supportsImages: true,
  supportsReasoning: true,
  supportsToolCall: true,
  onlyReasoning: true,
  reasoning: { canDisableThinking: false, supportedEfforts: ["low", "high"] },
}];

beforeEach(() => {
  clearCodeBuddyModelCache();
  db.connection = {
    id: "cb-conn-1",
    provider: "codebuddy-cn",
    isActive: true,
    accessToken: "token-1",
    providerSpecificData: {},
  };
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { models: liveModels } }),
  })));
});

afterEach(() => {
  clearCodeBuddyModelCache();
  setProviderCapsSource(null);
  setProviderThinkingLevelsSource(null);
  vi.unstubAllGlobals();
});

describe("CodeBuddy dashboard live catalog", () => {
  it("discovers the live catalog with caps and levels", async () => {
    const { models, warning } = await discoverConnectionModels(db.connection);
    expect(warning).toBeUndefined();
    const model = models.find((entry) => entry.id === "minimax-m4");
    expect(model).toMatchObject({
      id: "minimax-m4",
      name: "MiniMax-M4",
      contextLength: 1200000,
      isVL: true,
      isReasoning: true,
      thinking_levels: ["low", "high"],
    });
  });

  it("returns an empty list with a warning on upstream failure so callers keep static rows", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 503 })));
    const { models, warning } = await discoverConnectionModels(db.connection);
    expect(models).toEqual([]);
    expect(warning).toMatch(/CodeBuddy returned no models/i);
  });

  it("registers both CodeBuddy providers in the shared live catalog list", () => {
    expect(LIVE_CATALOG_PROVIDERS).toEqual(expect.arrayContaining(["codebuddy-cn", "codebuddy-intl"]));
  });
});
