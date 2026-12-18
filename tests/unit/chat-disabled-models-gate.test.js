// Disabled-model gate at the chat routing layer: a model hidden by the user
// (kv scope "disabledModels") must be refused BEFORE any upstream cost — no
// credential lookup, no proxy egress, no lane slot — with a 403 whose message
// names the flag. Regression guard for the fork bug where the ZCode hint
// compressor burned 860 upstream attempts / 2 days on oc/muse-spark-1.2
// that the user had already disabled in the dashboard.
import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  settings: { requireApiKey: false },
  attempts: [],
  disabledRows: {}, // alias-or-id → [modelId, ...]
}));

vi.mock("undici", () => ({ Agent: class Agent {} }), { virtual: true });
vi.mock("uuid", () => ({ v4: () => "00000000-0000-4000-8000-000000000000" }), { virtual: true });
vi.mock("open-sse/index.js", () => ({}));

const alerts = vi.hoisted(() => ({ emitAlert: vi.fn() }));
vi.mock("@/lib/alerts", () => ({
  emitAlert: alerts.emitAlert,
  EVENT_TYPES: {
    ALL_ACCOUNTS_LOCKED: "all-accounts-locked",
    BREAKER_OPEN: "breaker-open",
    BREAKER_RECOVERED: "breaker-recovered",
    PROXY_POOL_EXHAUSTED: "proxy-pool-exhausted",
    STRICTPROXY_VIOLATION: "strictproxy-violation",
    QUOTA_NEAR_LIMIT: "quota-near-limit",
    BUDGET_THRESHOLD: "budget-threshold",
    XRAY_NODE_DOWN: "xray-node-down",
    XRAY_ROTATION_FAILED: "xray-rotation-failed",
    TOTU_FETCH_FAILED: "totu-fetch-failed",
  },
  SEVERITY: { INFO: "info", WARN: "warn", CRITICAL: "critical" },
}));

vi.mock("@/sse/services/auth.js", () => ({
  getProviderCredentials: vi.fn(async () => {
    harness.attempts.push("credentials-lookup");
    return {
      connectionId: "conn-1",
      connectionName: "acc-1",
      providerSpecificData: {},
    };
  }),
  markAccountUnavailable: vi.fn(async () => ({ shouldFallback: true })),
  clearAccountError: vi.fn(async () => { }),
  extractApiKey: vi.fn(() => "sk-machine-keyid01-abcd"),
  isTrustedInternalRequest: vi.fn(async () => false),
  getApiKeyRow: vi.fn(async () => null),
}));

vi.mock("@/sse/services/model.js", () => ({
  // Mirror the real resolution for the alias form: "oc/..." parses to the
  // registry provider id "opencode" (PROVIDER_ID_TO_ALIAS: opencode→oc).
  getModelInfo: vi.fn(async (modelStr) => {
    const [first, ...rest] = String(modelStr).split("/");
    if (rest.length === 0) return { provider: null, model: first };
    const provider = first === "oc" ? "opencode" : first;
    return { provider, model: rest.join("/") };
  }),
  getComboModels: vi.fn(async () => null),
}));

vi.mock("@/lib/localDb", () => ({
  getSettings: vi.fn(async () => ({ ...harness.settings })),
  getProviderConnectionById: vi.fn(async () => null),
  getModelAliases: vi.fn(async () => ({})),
  getComboByName: vi.fn(async () => null),
  getProviderNodes: vi.fn(async () => []),
  getProviderConnections: vi.fn(async () => []),
}));

// The gate itself runs against the real disabledModelGate module; only the
// kv read is faked so the test pins the routing decision, not the DB driver.
vi.mock("@/lib/db/index.js", () => ({
  getDisabledByProvider: vi.fn(async (alias) => harness.disabledRows[alias] || []),
  getDisabledModels: vi.fn(async () => harness.disabledRows),
}));

vi.mock("open-sse/handlers/chatCore.js", () => ({
  handleChatCore: vi.fn(async (opts) => {
    harness.attempts.push("upstream-attempt:" + (opts.modelInfo?.model || opts.model));
    return { success: true, response: new Response("ok", { status: 200 }) };
  }),
}));

vi.mock("@/models", () => ({
  markProxyEntryCooldown: vi.fn(async () => { }),
  getProxyPoolById: vi.fn(async () => null),
  stampProxyEntryUsed: vi.fn(async () => null),
  getProxyPools: vi.fn(async () => []),
  updateProxyPool: vi.fn(async () => null),
}));
vi.mock("@/lib/network/proxyRotation.js", () => ({
  isProxyRotatableError: vi.fn(() => false),
  proxyCooldownForError: vi.fn(() => 0),
  groupHasAvailableEntry: vi.fn(() => true),
  isConnectionFailure: vi.fn(() => false),
}));
vi.mock("open-sse/services/projectId.js", () => ({ getProjectIdForConnection: vi.fn(async () => null) }));
vi.mock("@/lib/xray/modelFilterTraffic.js", () => ({
  beginLiveModelTraffic: vi.fn(() => null),
  wrapLiveModelResponse: vi.fn((r) => r),
}));
vi.mock("@/lib/xray/managedRotation.js", () => ({
  triggerManagedRotationOnProxyError: vi.fn(async () => null),
  waitForManagedRotationSettle: vi.fn(async () => true),
  noteManagedPoolConnFailure: vi.fn(() => { }),
}));
vi.mock("@/lib/xray/manager.js", () => ({ MANAGED_POOL_ID: "managed" }));
vi.mock("@/lib/xray/tester.js", () => ({ waitForSocksPortOpen: vi.fn(async () => true) }));
vi.mock("open-sse/utils/bypassHandler.js", () => ({ handleBypassRequest: vi.fn(() => null) }));
vi.mock("open-sse/services/capacityAdapter.js", () => ({
  augmentModelsWithCapacityAdapter: vi.fn((models) => models),
  withCapacityAdapterStripping: vi.fn((f) => f),
  getActiveAdapterStrategy: vi.fn(() => null),
}));
vi.mock("open-sse/services/combo.js", () => ({
  handleComboChat: vi.fn(),
  handleFusionChat: vi.fn(),
  detectRequiredCapabilities: vi.fn(() => new Set()),
}));
vi.mock("@/lib/headroom/detect", () => ({ DEFAULT_HEADROOM_URL: "" }));
vi.mock("@/lib/pxpipe/loader.js", () => ({ getTransform: vi.fn(async () => null) }));
vi.mock("@/lib/pxpipe/events.js", () => ({ appendPxpipeEvent: vi.fn(() => { }) }));
vi.mock("open-sse/utils/modelMarkers.js", () => ({
  stripModelContextMarker: vi.fn((model) => ({ model, contextMarker: null })),
}));
vi.mock("open-sse/translator/formats.js", () => ({
  detectFormatByEndpoint: vi.fn(() => null),
  FORMATS: {
    OPENAI: "openai", OPENAI_RESPONSES: "openai-responses", OPENAI_RESPONSE: "openai-response",
    CLAUDE: "claude", GEMINI: "gemini", GEMINI_CLI: "gemini-cli", GEMINI_WEB: "gemini-web",
    VERTEX: "vertex", CODEX: "codex", ANTIGRAVITY: "antigravity", KIRO: "kiro",
    CURSOR: "cursor", OLLAMA: "ollama", COMMANDCODE: "commandcode",
  },
}));
vi.mock("open-sse/services/systemoneRouter.js", () => ({ resolveSmartChoice: vi.fn(async () => null) }));
vi.mock("@/sse/services/keyAccess.js", () => ({
  getKeyAccessContext: vi.fn(async () => null),
  enforceKeyAccess: vi.fn(async () => null),
  filterAdapterModels: vi.fn(async (_ka, models) => models),
}));
vi.mock("@/sse/services/keyBudgets.js", () => ({ checkKeyBudget: vi.fn(async () => null) }));
vi.mock("open-sse/services/accountFallback.js", () => ({ formatRetryAfter: vi.fn(() => "soon") }));
vi.mock("open-sse/services/tokenRefresh.js", () => ({
  TOKEN_EXPIRY_BUFFER_MS: 120_000,
  checkAndRefreshToken: vi.fn(async (_p, creds) => creds),
  updateProviderCredentials: vi.fn(async () => { }),
}));
vi.mock("open-sse/services/circuitBreaker.js", () => ({
  checkBreaker: vi.fn(async () => null),
  recordFailure: vi.fn(() => { }),
  recordSuccess: vi.fn(() => { }),
}));
vi.mock("open-sse/utils/claudeCloaking.js", () => ({ classifyClaudeError: vi.fn(() => null) }));
vi.mock("open-sse/utils/upstreamHeaders.js", () => ({ upstreamResponseHeaders: vi.fn(() => ({})) }));
vi.mock("@/sse/services/antigravityQuota.js", () => ({
  handleAntigravityQuotaError: vi.fn(async () => null),
  clearAntigravityStrikes: vi.fn(() => { }),
  isStrikeBlocked: vi.fn(() => false),
}));
vi.mock("open-sse/utils/sessionManager.js", () => ({ resolveRoutingSessionId: vi.fn(() => null) }));

import { handleChat } from "@/sse/handlers/chat.js";
import { getDisabledByProvider } from "@/lib/db/index.js";

function chatRequest(model) {
  return new Request("http://localhost/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: "hi" }] }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  harness.settings = { requireApiKey: false };
  harness.attempts = [];
  harness.disabledRows = {};
});

describe("disabled-model gate at the chat routing layer", () => {
  it("refuses a disabled model with 403 and names the flag", async () => {
    harness.disabledRows = { oc: ["muse-spark-1.2-contributor-free"] };
    const res = await handleChat(chatRequest("oc/muse-spark-1.2-contributor-free"));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.message).toContain("disabled");
    expect(body.error.message).toContain("muse-spark-1.2-contributor-free");
    // Zero upstream cost: neither credentials nor the chat core ran.
    expect(harness.attempts).toHaveLength(0);
  });

  it("refuses a disabled model keyed by provider id too", async () => {
    harness.disabledRows = { opencode: ["muse-spark-1.2-contributor-free"] };
    const res = await handleChat(chatRequest("oc/muse-spark-1.2-contributor-free"));
    expect(res.status).toBe(403);
    expect(harness.attempts).toHaveLength(0);
  });

  it("refuses a disabled model even with a thinking suffix (model(low))", async () => {
    // chatCore only unwraps the suffix AFTER the gate — the gate must
    // normalize first or a suffixed call bypasses the disabled flag.
    harness.disabledRows = { oc: ["muse-spark-1.2-contributor-free"] };
    const res = await handleChat(chatRequest("oc/muse-spark-1.2-contributor-free(minimal)"));
    expect(res.status).toBe(403);
    const body = await res.json();
    // The message names the base id, not the suffixed form.
    expect(body.error.message).toContain("muse-spark-1.2-contributor-free");
    expect(body.error.message).not.toContain("(minimal)");
    expect(harness.attempts).toHaveLength(0);
  });

  it("lets a non-disabled sibling model through to the upstream attempt", async () => {
    harness.disabledRows = { oc: ["muse-spark-1.2-contributor-free"] };
    const res = await handleChat(chatRequest("oc/mimo-v2.6-flash-free"));
    expect(res.status).toBe(200);
    expect(harness.attempts).toContain("upstream-attempt:mimo-v2.6-flash-free");
  });

  it("no disabled rows at all: request routes normally", async () => {
    const res = await handleChat(chatRequest("oc/deepseek-v4.1-flash-free"));
    expect(res.status).toBe(200);
    expect(getDisabledByProvider).toHaveBeenCalled();
    expect(harness.attempts).toContain("upstream-attempt:deepseek-v4.1-flash-free");
  });
});
