// The xray model filter must never send a chat completion against a noAuth
// free-lane provider (OpenCode Free) UNLESS the user opted into freeChatProbe:
// every probe spends real free-tier quota, and probes share the process-wide
// stable session while hopping it across every tested exit IP — the pattern
// the upstream gate flags, after which the user's own traffic 429s
// FreeUsageLimitError. Default free-lane probes judge nodes by tunnel
// connectivity (exit-IP fetch); with freeChatProbe the probe rides the real
// chat path so "usable" means the exit IP truly answers the model.
//
// Mock surface copied from xray-filter-multi-sub-fixes.test.js.
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("node:fs", async (importOriginal) => importOriginal());
vi.mock("../../src/lib/xray/configBuilder.js", () => ({
  buildClientConfig: vi.fn(),
  validateLink: vi.fn(() => ({ ok: true })),
}));
vi.mock("../../src/lib/xray/reaper.js", () => ({ reapOrphanedTempProbes: vi.fn() }));
vi.mock("../../src/lib/xray/parser.js", () => ({ convertLink: vi.fn() }));
vi.mock("../../src/lib/xray/installer.js", () => ({
  isXrayInstalled: vi.fn(() => false),
  getXrayConfigPath: vi.fn(() => "/tmp/xray/config.json"),
  getXrayBinaryPath: vi.fn(() => "/tmp/xray/xray"),
  getInstalledVersion: vi.fn(() => null),
  getXrayRuntimeVersion: vi.fn(async () => null),
  installXray: vi.fn(),
  getXrayDir: vi.fn(() => "/tmp/xray"),
}));
vi.mock("../../src/lib/xray/process.js", () => ({
  startManagedXray: vi.fn(),
  stopXray: vi.fn(() => ({ stopped: false })),
  getManagedPid: vi.fn(() => null),
  getVerifiedManagedPid: vi.fn(() => null),
  getXrayLogTail: vi.fn(() => ""),
  spawnTempXray: vi.fn(),
  spawnNextManagedXray: vi.fn(),
  setManagedPid: vi.fn(),
  terminateXrayPid: vi.fn(async () => {}),
  getDrainingPids: vi.fn(() => []),
  addDrainingPid: vi.fn(),
  removeDrainingPid: vi.fn(),
}));
vi.mock("../../src/lib/xray/tester.js", () => ({
  testProxy: vi.fn(),
  testProxyLatency: vi.fn(async () => 0),
  isSocksPortOpen: vi.fn(async () => false),
  testProxyExitIpWithUri: vi.fn(),
  waitForSocksPortOpen: vi.fn(async () => false),
}));
vi.mock("../../src/lib/xray/apiFilter.js", () => ({
  startFilterXray: vi.fn(),
  stopFilterXray: vi.fn(),
  probeConfigViaApi: vi.fn(),
}));
vi.mock("../../src/lib/db/repos/xrayRepo.js", () => ({
  getSelectedXrayConfig: vi.fn(async () => null),
  getXrayConfigById: vi.fn(async () => null),
  setSelectedXrayConfig: vi.fn(),
  updateXrayTestResult: vi.fn(),
  getXrayConfigs: vi.fn(async () => []),
  getXraySyncState: vi.fn(async () => ({})),
  deleteXrayConfig: vi.fn(),
}));
vi.mock("../../src/lib/db/repos/modelFilterResultsRepo.js", () => ({
  getModelFilterResultsByConfigIds: vi.fn(async () => new Map()),
  getModelFilterCacheStats: vi.fn(async () => ({})),
  upsertModelFilterResult: vi.fn(),
  clearModelFilterResultsByModel: vi.fn(),
  deleteModelFilterResultsByConfigIds: vi.fn(),
  getNextHealthyConfigsForModel: vi.fn(async () => []),
  getModelFilterResult: vi.fn(),
}));
vi.mock("../../src/lib/db/repos/proxyPoolsRepo.js", () => ({
  getProxyPoolById: vi.fn(async () => null),
  createProxyPool: vi.fn(),
  updateProxyPool: vi.fn(),
}));
vi.mock("../../src/lib/db/repos/settingsRepo.js", () => ({
  getSettings: vi.fn(async () => ({})),
  updateSettings: vi.fn(),
}));
vi.mock("@/sse/services/model.js", () => ({ getModelInfo: vi.fn(async () => null) }));
vi.mock("@/sse/services/auth.js", () => ({
  getProviderCredentials: vi.fn(async () => null),
}));
vi.mock("@/sse/services/tokenRefresh.js", () => ({
  checkAndRefreshToken: vi.fn(async (p, c) => c),
}));
vi.mock("open-sse/handlers/chatCore.js", () => ({
  handleChatCore: vi.fn(async () => {
    throw new Error("handleChatCore must not run for free-lane filter probes");
  }),
}), { virtual: true });
vi.mock("@/lib/headroom/detect", () => ({ DEFAULT_HEADROOM_URL: "https://example.com" }), { virtual: true });
vi.mock("../../src/lib/xray/modelFilterTraffic.js", () => ({
  getActiveLiveTrafficCount: vi.fn(() => 0),
  getLiveTrafficQuietForMs: vi.fn(() => 99999),
  waitForLiveTrafficQuiet: vi.fn(async () => true),
  beginLiveModelTraffic: vi.fn(),
  wrapLiveModelResponse: vi.fn(),
}));

const { _probeModelViaChatCoreForTests, isProbeInfraError, filterConfigsByModel, runModelFilterFromSettings, getFreeLaneQuotaResetAt } = await import("../../src/lib/xray/manager.js");
const { isNoAuthFreeChatProvider, isFreeLaneProbeStarvation, isFreeLaneQuotaExhausted, parseRetryAfterSec } = await import("../../src/lib/xray/modelProbe.js");
const { testProxyExitIpWithUri } = await import("../../src/lib/xray/tester.js");
const { handleChatCore } = await import("open-sse/handlers/chatCore.js");
const { getProviderCredentials } = await import("@/sse/services/auth.js");
const { getXrayConfigs } = await import("../../src/lib/db/repos/xrayRepo.js");
const { getModelInfo } = await import("@/sse/services/model.js");
const { startFilterXray, stopFilterXray, probeConfigViaApi } = await import("../../src/lib/xray/apiFilter.js");
const { upsertModelFilterResult } = await import("../../src/lib/db/repos/modelFilterResultsRepo.js");

const FREE_MODEL = { provider: "opencode", model: "beam-free" };
const SOCKS = "socks5://u:p@127.0.0.1:51999";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("model-filter free-lane guard (noAuth providers)", () => {
  it("flags noAuth free providers — opencode yes, keyed lanes no", () => {
    expect(isNoAuthFreeChatProvider("opencode")).toBe(true);
    expect(isNoAuthFreeChatProvider("opencode-zen")).toBe(false);
    expect(isNoAuthFreeChatProvider("opencode-go")).toBe(false);
    expect(isNoAuthFreeChatProvider("deepseek")).toBe(false);
    expect(isNoAuthFreeChatProvider("unknown-provider")).toBe(false);
  });

  it("treats the busy-lane wording as infra (a saturated lane is no verdict about the node)", () => {
    expect(isProbeInfraError("OpenCode free lane saturated (max 3 concurrent children; queue timeout)")).toBe(true);
    expect(isProbeInfraError("Probe timed out after 20000ms (spawn)")).toBe(false);
  });

  it("classifies free-lane chat-probe starvation apart from node evidence", () => {
    const timeout = Object.assign(new Error("Probe timed out after 20000ms (spawn)"), { name: "TimeoutError" });
    // Opt-in chat probe on the shared lane: the 3-child queue is the suspect.
    expect(isFreeLaneProbeStarvation({ provider: "opencode", error: timeout, freeChatProbe: true })).toBe(true);
    // Tunnel checks (freeChatProbe off) DO measure the node.
    expect(isFreeLaneProbeStarvation({ provider: "opencode", error: timeout, freeChatProbe: false })).toBe(false);
    // Keyed lanes have their own account; a timeout is node evidence.
    expect(isFreeLaneProbeStarvation({ provider: "opencode-go", error: timeout, freeChatProbe: true })).toBe(false);
    expect(isFreeLaneProbeStarvation({
      provider: "opencode",
      error: new Error("OpenCode free lane saturated (max 3 concurrent children; queue timeout)"),
      freeChatProbe: true,
    })).toBe(true);
    expect(isFreeLaneProbeStarvation({ provider: "opencode", error: new Error("connect ECONNREFUSED"), freeChatProbe: true })).toBe(false);
  });

  it("api-mode probe on a free-lane model checks the exit IP and never calls handleChatCore", async () => {
    testProxyExitIpWithUri.mockResolvedValue("203.0.113.7");
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000);

    expect(result).toMatchObject({ ok: true, status: 200, error: null, chatProbeSkipped: true });
    expect(handleChatCore).not.toHaveBeenCalled();
    expect(getProviderCredentials).not.toHaveBeenCalled();
    expect(testProxyExitIpWithUri).toHaveBeenCalledWith(SOCKS, expect.any(Number));
  });

  it("api-mode probe on a free-lane model fails cleanly when the tunnel routes nothing", async () => {
    testProxyExitIpWithUri.mockRejectedValue(new Error("socks connect timeout"));
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000);

    expect(result.ok).toBe(false);
    expect(result.status).toBe(0);
    expect(String(result.error)).toMatch(/free-lane/i);
    expect(handleChatCore).not.toHaveBeenCalled();
  });

  it("keyed providers keep the real chat probe path", async () => {
    // getProviderCredentials is mocked to null: reaching it (instead of the
    // free-lane branch) proves the guard did not intercept a keyed provider.
    const result = await _probeModelViaChatCoreForTests({ provider: "opencode-go", model: "glm-5.3" }, SOCKS, 20000);
    expect(result).toMatchObject({ ok: false, status: 503 });
    expect(getProviderCredentials).toHaveBeenCalledWith("opencode-go", expect.any(Set), "glm-5.3");
    expect(testProxyExitIpWithUri).not.toHaveBeenCalled();
  });
});

describe("model-filter free-lane OPT-IN real chat probe (freeChatProbe)", () => {
  const NOAUTH_CREDS = {
    id: "noauth",
    connectionId: "noauth",
    accessToken: "public",
    isActive: true,
    providerSpecificData: {},
  };

  beforeEach(() => {
    getProviderCredentials.mockResolvedValue(NOAUTH_CREDS);
    handleChatCore.mockImplementation(async () => ({
      success: true,
      response: new Response(JSON.stringify({ ok: true }), { status: 200 }),
    }));
  });

  it("freeChatProbe=true rides the real chat path with a per-config session tag", async () => {
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000, {
      freeChatProbe: true,
      probeTag: "xray-model-filter-api:cfg-42",
    });

    expect(result).toMatchObject({ ok: true, status: 200, error: null });
    expect(testProxyExitIpWithUri).not.toHaveBeenCalled();
    expect(getProviderCredentials).toHaveBeenCalledWith("opencode", expect.any(Set), FREE_MODEL.model);
    expect(handleChatCore).toHaveBeenCalledTimes(1);
    const psd = handleChatCore.mock.calls[0][0].credentials.providerSpecificData;
    expect(psd.connectionProxyUrl).toBe(SOCKS);
    expect(psd.connectionProxyPoolId).toBe("xray-model-filter-api");
    expect(psd.connectionProxyProbeTag).toBe("xray-model-filter-api:cfg-42");
    expect(psd.strictProxy).toBe(true);
  });

  it("freeChatProbe=true keeps the tunnelOk shape on upstream 429 (node works, quota burned)", async () => {
    handleChatCore.mockImplementation(async () => ({
      success: true,
      response: new Response(JSON.stringify({ error: { message: "FreeUsageLimitError" } }), { status: 429 }),
    }));
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000, {
      freeChatProbe: true,
      probeTag: "xray-model-filter-api:cfg-42",
    });

    expect(result).toMatchObject({ ok: false, tunnelOk: true, status: 429 });
    expect(String(result.error)).toMatch(/FreeUsageLimitError/);
  });

  it("freeChatProbe=true marks a saturated lane as infraError, not a node failure", async () => {
    handleChatCore.mockImplementation(async () => ({
      success: false,
      status: 502,
      error: "OpenCode free lane saturated (max 3 concurrent children; queue timeout)",
    }));
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000, {
      freeChatProbe: true,
      probeTag: "xray-model-filter-api:cfg-7",
    });

    expect(result).toMatchObject({ ok: false, status: 502, infraError: true });
  });

  it("a timed-out free-lane chat probe aborts the run instead of blacklisting every config", async () => {
    const { getSettings } = await import("../../src/lib/db/repos/settingsRepo.js");
    getSettings.mockResolvedValue({ xrayFilterMode: "api" });
    getModelInfo.mockResolvedValue({ provider: "opencode", model: "beam-free" });
    getXrayConfigs.mockResolvedValue([
      { id: "cfg-1", name: "node-1", host: "1.1.1.1", country: "SG", link: "vless://a" },
      { id: "cfg-2", name: "node-2", host: "2.2.2.2", country: "JP", link: "vless://b" },
      { id: "cfg-3", name: "node-3", host: "3.3.3.3", country: "US", link: "vless://c" },
    ]);
    startFilterXray.mockResolvedValue({ socksPort: 53080, apiPort: 15491, pid: 1 });
    stopFilterXray.mockResolvedValue({});
    const timeout = Object.assign(new Error("Probe timed out after 50ms (api)"), { name: "TimeoutError" });
    probeConfigViaApi.mockRejectedValue(timeout);

    const result = await filterConfigsByModel({
      model: "oc/beam-free", all: true, freeChatProbe: true, timeoutMs: 50, pauseOnTraffic: false,
    });

    expect(result.abortedReason).toMatch(/free-lane probe starvation/);
    expect(result.tested).toBe(0);
    // No verdict was recorded: the run never claimed those nodes failed.
    expect(upsertModelFilterResult).not.toHaveBeenCalled();
  });

  it("freeChatProbe omitted/false keeps the connectivity-only guard (default unchanged)", async () => {
    testProxyExitIpWithUri.mockResolvedValue("198.51.100.9");
    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000);
    expect(result).toMatchObject({ ok: true, chatProbeSkipped: true });
    expect(handleChatCore).not.toHaveBeenCalled();
  });
});

// An exhausted free-tier bucket is a fact about the exit IP, not about the
// node being probed: the whole 429 must abort the run and hold the scheduled
// loop until `retry-after`. Recording per-config verdicts wrote 1,110 bogus
// "node failed" rows in one day on a single IP.
describe("model-filter free-lane quota exhaustion (429 FreeUsageLimitError)", () => {
  it("classifies an exhausted bucket apart from node evidence", () => {
    expect(isFreeLaneQuotaExhausted({ provider: "opencode", status: 429, freeChatProbe: true })).toBe(true);
    expect(isFreeLaneQuotaExhausted({
      provider: "opencode",
      error: new Error('{"type":"error","error":{"type":"FreeUsageLimitError"}}'),
      freeChatProbe: true,
    })).toBe(true);
    // Tunnel checks never spend quota; keyed lanes own their own bucket.
    expect(isFreeLaneQuotaExhausted({ provider: "opencode", status: 429, freeChatProbe: false })).toBe(false);
    expect(isFreeLaneQuotaExhausted({ provider: "opencode-go", status: 429, freeChatProbe: true })).toBe(false);
    expect(isFreeLaneQuotaExhausted({ provider: "opencode", status: 500, freeChatProbe: true })).toBe(false);
  });

  it("reads retry-after as seconds and tolerates a missing header", () => {
    expect(parseRetryAfterSec(new Headers({ "retry-after": "47304" }))).toBe(47304);
    expect(parseRetryAfterSec(new Headers({}))).toBeNull();
    expect(parseRetryAfterSec(undefined)).toBeNull();
  });

  it("carries retry-after through the 429 probe result", async () => {
    getProviderCredentials.mockResolvedValue({
      id: "noauth", connectionId: "noauth", accessToken: "public", isActive: true, providerSpecificData: {},
    });
    handleChatCore.mockImplementation(async () => ({
      success: true,
      response: new Response(JSON.stringify({ error: { message: "FreeUsageLimitError" } }), {
        status: 429,
        headers: { "retry-after": "47304" },
      }),
    }));

    const result = await _probeModelViaChatCoreForTests(FREE_MODEL, SOCKS, 20000, {
      freeChatProbe: true,
      probeTag: "xray-model-filter-api:cfg-429",
    });

    expect(result).toMatchObject({ ok: false, tunnelOk: true, status: 429, retryAfterSec: 47304 });
  });

  it("aborts the run on the first 429, records no verdict, and holds auto-runs until the reset", async () => {
    const { getSettings } = await import("../../src/lib/db/repos/settingsRepo.js");
    getSettings.mockResolvedValue({ xrayFilterMode: "api" });
    getModelInfo.mockResolvedValue({ provider: "opencode", model: "beam-free" });
    getXrayConfigs.mockResolvedValue([
      { id: "cfg-1", name: "node-1", host: "1.1.1.1", country: "SG", link: "vless://a" },
      { id: "cfg-2", name: "node-2", host: "2.2.2.2", country: "JP", link: "vless://b" },
      { id: "cfg-3", name: "node-3", host: "3.3.3.3", country: "US", link: "vless://c" },
    ]);
    startFilterXray.mockResolvedValue({ socksPort: 53080, apiPort: 15491, pid: 1 });
    stopFilterXray.mockResolvedValue({});
    probeConfigViaApi.mockResolvedValue({
      ok: false,
      tunnelOk: true,
      status: 429,
      error: '{"type":"error","error":{"type":"FreeUsageLimitError"}}',
      retryAfterSec: 3600,
    });

    const result = await filterConfigsByModel({
      model: "oc/beam-free", all: true, freeChatProbe: true, timeoutMs: 50, pauseOnTraffic: false,
    });

    expect(result.abortedReason).toMatch(/free-lane quota exhausted/);
    expect(result.tested).toBe(0);
    expect(upsertModelFilterResult).not.toHaveBeenCalled();
    expect(getFreeLaneQuotaResetAt()).toBeGreaterThan(Date.now());

    getSettings.mockResolvedValue({ xrayModelFilterEnabled: true, xrayModelFilterModel: "oc/beam-free" });
    const auto = await runModelFilterFromSettings("auto-sync");
    expect(auto).toMatchObject({ skipped: true, reason: "free_lane_quota" });
    expect(getXrayConfigs).toHaveBeenCalledTimes(1); // the skipped run never probed
  });
});
