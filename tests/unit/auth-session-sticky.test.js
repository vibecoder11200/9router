// Session-sticky account selection: one conversation must keep landing on the
// same provider account so the upstream KV prefix cache stays warm, while
// stateless callers keep the legacy round-robin rotation.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/localDb", () => ({
  getProviderConnections: vi.fn(),
  validateApiKey: vi.fn(),
  updateProviderConnection: vi.fn(),
  getSettings: vi.fn(),
  getProxyPools: vi.fn(),
}));
vi.mock("@/lib/network/connectionProxy", () => ({
  resolveConnectionProxyConfig: vi.fn(),
  pickProxyPoolId: vi.fn(),
  isStrictProxyFailure: () => false,
}));
vi.mock("@/sse/services/antigravityQuota.js", () => ({
  getAntigravityQuotaCache: vi.fn(() => null),
  getAntigravityModelQuota: vi.fn(() => null),
}));
vi.mock("@/sse/services/codexQuotaRecovery.js", () => ({
  recoverCodexRateLimitLocks: vi.fn(async () => false),
}));
vi.mock("@/sse/utils/logger.js", () => ({
  debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), maskKey: vi.fn((k) => k),
}));

import { getProviderConnections, getSettings, updateProviderConnection } from "@/lib/localDb";
import { resolveConnectionProxyConfig } from "@/lib/network/connectionProxy";
import { getProviderCredentials } from "@/sse/services/auth.js";

const PROVIDER = "kilocode";

const CONNECTION = (id, extra = {}) => ({
  id,
  provider: PROVIDER,
  authType: "apikey",
  apiKey: `key-${id}`,
  isActive: 1,
  name: id,
  providerSpecificData: {},
  ...extra,
});

const THREE_ACCOUNTS = [
  CONNECTION("conn-c", { lastUsedAt: "2026-12-09T10:00:00.000Z" }),
  CONNECTION("conn-a", { lastUsedAt: "2026-12-09T12:00:00.000Z" }),
  CONNECTION("conn-b"),
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getProviderConnections).mockResolvedValue(THREE_ACCOUNTS);
  vi.mocked(getSettings).mockResolvedValue({ fallbackStrategy: "session-sticky" });
  vi.mocked(updateProviderConnection).mockResolvedValue(undefined);
  vi.mocked(resolveConnectionProxyConfig).mockResolvedValue({
    connectionProxyEnabled: false,
    connectionProxyUrl: "",
    connectionNoProxy: "",
    proxyPoolId: null,
    proxyEntryId: null,
    vercelRelayUrl: "",
    strictProxy: false,
  });
});

describe("session-sticky account selection", () => {
  it("returns the same account for repeated calls with the same session", async () => {
    const first = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });
    const second = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });
    const third = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });

    expect(first.connectionId).toBeTruthy();
    expect(second.connectionId).toBe(first.connectionId);
    expect(third.connectionId).toBe(first.connectionId);
  });

  it("ignores global recency so a parallel session cannot steal the account", async () => {
    // conn-a is the most recently used account, which round-robin would pick.
    const pinned = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });
    vi.mocked(getProviderConnections).mockResolvedValue([
      CONNECTION("conn-c"),
      CONNECTION("conn-a", { lastUsedAt: "2026-12-09T23:00:00.000Z", consecutiveUseCount: 1 }),
      CONNECTION("conn-b", { lastUsedAt: "2026-12-09T22:00:00.000Z" }),
    ]);

    const again = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });

    expect(again.connectionId).toBe(pinned.connectionId);
    expect(updateProviderConnection).not.toHaveBeenCalled();
  });

  it("spreads different sessions across the available accounts", async () => {
    const picked = new Set();
    for (let i = 0; i < 12; i += 1) {
      const creds = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: `conversation-${i}` });
      picked.add(creds.connectionId);
    }

    expect(picked.size).toBeGreaterThan(1);
  });

  it("fails over to another account when the chosen one is excluded", async () => {
    const first = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });
    const retry = await getProviderCredentials(PROVIDER, new Set([first.connectionId]), "model-a", {
      sessionId: "conversation-1",
    });

    expect(retry.connectionId).toBeTruthy();
    expect(retry.connectionId).not.toBe(first.connectionId);
  });

  it("falls back to round-robin when the client sends no session id", async () => {
    const creds = await getProviderCredentials(PROVIDER, null, "model-a", {});

    // conn-a carries the newest lastUsedAt and is under the sticky limit.
    expect(creds.connectionId).toBe("conn-a");
    expect(updateProviderConnection).toHaveBeenCalledTimes(1);
  });

  it("honours a per-provider override over the global strategy", async () => {
    vi.mocked(getSettings).mockResolvedValue({
      fallbackStrategy: "round-robin",
      providerStrategies: { [PROVIDER]: { fallbackStrategy: "session-sticky" } },
    });

    const first = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });
    const second = await getProviderCredentials(PROVIDER, null, "model-a", { sessionId: "conversation-1" });

    expect(second.connectionId).toBe(first.connectionId);
    expect(updateProviderConnection).not.toHaveBeenCalled();
  });
});
