// The usage SSE stream aggregates a window (its full push walks the whole
// period), so it must aggregate the period the dashboard is showing. Its full
// push also lands AFTER the lightweight push — the client keeps the last
// message — so the live request fields must be re-read after the aggregation,
// not snapshotted before it.
import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUsageStats: vi.fn(),
  getActiveRequests: vi.fn(),
  emitter: { on: vi.fn(), off: vi.fn() },
}));

vi.mock("@/lib/usageDb", () => ({
  getUsageStats: mocks.getUsageStats,
  getActiveRequests: mocks.getActiveRequests,
  statsEmitter: mocks.emitter,
}));

const { GET } = await import("../../src/app/api/usage/stream/route.js");

async function firstEvent(url) {
  const res = await GET(new Request(url));
  const reader = res.body.getReader();
  const { value } = await reader.read();
  await reader.cancel();
  const text = new TextDecoder().decode(value);
  const line = text.split("\n").find((l) => l.startsWith("data: "));
  return JSON.parse(line.slice(6));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getActiveRequests.mockResolvedValue({ activeRequests: [], recentRequests: [], errorProvider: "" });
});

describe("usage SSE stream period + live fields", () => {
  it("aggregates the requested period", async () => {
    mocks.getUsageStats.mockResolvedValue({ totalRequests: 1 });

    await firstEvent("http://localhost/api/usage/stream?period=24h");

    expect(mocks.getUsageStats).toHaveBeenCalledWith("24h");
  });

  it("falls back to the all-time window for an unknown period", async () => {
    mocks.getUsageStats.mockResolvedValue({ totalRequests: 1 });

    await firstEvent("http://localhost/api/usage/stream?period=forever");

    expect(mocks.getUsageStats).toHaveBeenCalledWith("all");
  });

  it("re-reads live fields after the aggregation, so the last message is the fresh one", async () => {
    mocks.getUsageStats.mockResolvedValue({
      activeRequests: [{ provider: "stale", model: "m", account: "a", count: 1 }],
      recentRequests: [],
    });

    const message = await firstEvent("http://localhost/api/usage/stream?period=today");

    expect(message.activeRequests).toEqual([]);
    expect(message.recentRequests).toEqual([]);
    expect(mocks.getActiveRequests).toHaveBeenCalled();
  });
});
