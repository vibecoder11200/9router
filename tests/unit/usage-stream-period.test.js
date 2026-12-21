// Upstream v0.6.x stream protocol: the SSE stream is PERIOD-INDEPENDENT —
// live activity (providers with in-flight requests) rides a lightweight
// `activity` event, full stats are pushed once at connect and again on
// emitter "update" (quick live push first, full recalc second). The displayed
// period is fetched by the client from /api/usage/stats?period=… instead.
// The fork's "live fields must be fresh" invariant lives in the quick push:
// getActiveRequests is re-read right before the enqueue, and the real
// getUsageStats recomputes the snapshot at aggregation end (single source of
// truth in usageRepo), so the last message can never carry a stale active set.
import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUsageStats: vi.fn(),
  getActiveRequests: vi.fn(),
  getActiveProviders: vi.fn(),
  emitter: { on: vi.fn(), off: vi.fn() },
}));

vi.mock("@/lib/usageDb", () => ({
  getUsageStats: mocks.getUsageStats,
  getActiveRequests: mocks.getActiveRequests,
  getActiveProviders: mocks.getActiveProviders,
  statsEmitter: mocks.emitter,
}));

const { GET } = await import("../../src/app/api/usage/stream/route.js");

// Read the stream until `count` `data:` messages were seen (the `activity`
// event also carries a data: line, so message order matters).
async function readEvents(url, count = 2) {
  const res = await GET(new Request(url));
  const reader = res.body.getReader();
  const messages = [];
  let buffer = "";
  while (messages.length < count) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += new TextDecoder().decode(value);
    let idx;
    while ((idx = buffer.indexOf("\n\n")) >= 0 && messages.length < count) {
      const frame = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const eventLine = frame.split("\n").find((l) => l.startsWith("event: "));
      const dataLine = frame.split("\n").find((l) => l.startsWith("data: "));
      if (dataLine) messages.push({ event: eventLine?.slice(7).trim() || "message", data: JSON.parse(dataLine.slice(6)) });
    }
  }
  await reader.cancel();
  return messages;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getActiveRequests.mockResolvedValue({ activeRequests: [], recentRequests: [], errorProvider: "" });
  mocks.getActiveProviders.mockReturnValue([]);
});

describe("usage SSE stream (v0.6.x live protocol)", () => {
  it("streams period-independent stats; the period is not re-aggregated per connection", async () => {
    mocks.getUsageStats.mockResolvedValue({ totalRequests: 1 });

    const messages = await readEvents("http://localhost/api/usage/stream", 2);

    // First frame: the lightweight activity event — never waits for usage totals.
    expect(messages[0].event).toBe("activity");
    // Second frame: the initial full push, computed with no period argument.
    expect(messages[1].data).toEqual({ totalRequests: 1 });
    expect(mocks.getUsageStats).toHaveBeenCalledWith();
    // A period query param is ignored by the stream — the client drives the
    // period via /api/usage/stats.
    await readEvents("http://localhost/api/usage/stream?period=24h", 2);
    expect(mocks.getUsageStats).not.toHaveBeenCalledWith("24h");
  });

  it("re-reads live fields for the quick push, so activity is never stale", async () => {
    mocks.getUsageStats.mockResolvedValue({ totalRequests: 5 });
    mocks.getActiveRequests.mockResolvedValue({
      activeRequests: [{ provider: "claude", model: "m", account: "a", count: 1 }],
      recentRequests: [],
      errorProvider: "",
    });

    // Connect (activity + initial full push).
    await readEvents("http://localhost/api/usage/stream", 2);

    // Open the watching connection first, then fire ITS "update" handler: a
    // handler captured earlier belongs to a cancelled stream (its enqueue
    // throws into a closed controller), so the LAST registered handler is the
    // one wired to the stream we hold open.
    const watching = readEvents("http://localhost/api/usage/stream", 3);
    await new Promise((r) => setTimeout(r, 50)); // let the route's async start() register
    const updateCalls = mocks.emitter.on.mock.calls.filter(([name]) => name === "update");
    const onUpdate = updateCalls[updateCalls.length - 1]?.[1];
    expect(onUpdate).toBeTypeOf("function");
    await onUpdate();
    const all = await watching;

    // The quick push carries the re-read live fields BEFORE the full recalc.
    expect(all[2].data.activeRequests).toEqual([{ provider: "claude", model: "m", account: "a", count: 1 }]);
    expect(mocks.getActiveRequests).toHaveBeenCalled();
  });
});
