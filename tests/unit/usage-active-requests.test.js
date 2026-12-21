// Live active-request tracking must include requests that run WITHOUT a
// connection row (noAuth/free providers like opencode) — otherwise the usage
// topology never lights up for exactly those providers. getActiveRequests
// surfaces them from pendingRequests.byModel with a synthetic account label.
//
// Upstream v0.6.x trackPendingRequest returns a per-request handle
// {finish, touch} backed by a 15-min idle force-stop per request; the fork's
// former 60s shared force-stop + release-closure regressions are re-expressed
// against the handle design (same intents, per-request timers).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

// PENDING_IDLE_TIMEOUT_MS in src/lib/db/repos/usageRepo.js (upstream v0.6.x).
const IDLE = 15 * 60 * 1000;

let tempDir;
let db;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "9router-active-req-"));
  process.env.DATA_DIR = tempDir;
  vi.resetModules();
  db = await import("@/lib/db/index.js");
  await db.initDb();
});

afterAll(() => {
  // Best-effort on Windows: better-sqlite3 may still hold the WAL file open,
  // which makes rmSync EPERM — a leftover temp dir is harmless.
  try {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  } catch { /* locked by open db handle */ }
});

describe("getActiveRequests — connection-less providers", () => {
  it("surfaces pending requests that have no connectionId", async () => {
    db.trackPendingRequest("mimo-v2.5-free", "opencode", undefined, true);
    try {
      const { activeRequests } = await db.getActiveRequests();
      const entry = activeRequests.find((a) => a.provider === "opencode");
      expect(entry).toBeDefined();
      expect(entry.model).toBe("mimo-v2.5-free");
      expect(entry.account).toBe("Free (no connection)");
      expect(entry.count).toBe(1);
    } finally {
      db.trackPendingRequest("mimo-v2.5-free", "opencode", undefined, false);
    }
  });

  it("counts per model+provider and clears when every request finishes", async () => {
    db.trackPendingRequest("m-a", "p1", undefined, true);
    db.trackPendingRequest("m-a", "p1", undefined, true);
    const during = await db.getActiveRequests();
    expect(during.activeRequests.find((a) => a.provider === "p1")?.count).toBe(2);

    db.trackPendingRequest("m-a", "p1", undefined, false);
    db.trackPendingRequest("m-a", "p1", undefined, false);
    const after = await db.getActiveRequests();
    expect(after.activeRequests.find((a) => a.provider === "p1")).toBeUndefined();
  });

  it("does not double-count requests that already carry a connectionId", async () => {
    db.trackPendingRequest("m-b", "p2", "conn-1", true);
    db.trackPendingRequest("m-b", "p2", undefined, true);
    try {
      const { activeRequests } = await db.getActiveRequests();
      const entries = activeRequests.filter((a) => a.provider === "p2");
      const total = entries.reduce((sum, e) => sum + e.count, 0);
      expect(total).toBe(2);
      expect(entries.some((e) => e.account === "Free (no connection)")).toBe(true);
      expect(entries.some((e) => e.account.startsWith("Account "))).toBe(true);
    } finally {
      db.trackPendingRequest("m-b", "p2", "conn-1", false);
      db.trackPendingRequest("m-b", "p2", undefined, false);
    }
  });

  // Regression: a finish used to clearTimeout unconditionally, so with two
  // concurrent same-key requests the FIRST finish killed the safety timer of
  // the still-running sibling — if that sibling never finished (probe timeout
  // abandonment, stalled stream) the pending entry stayed active forever and
  // the usage topology kept animating with no requests.
  it("re-arms the force-stop timer when a sibling finishes first", async () => {
    vi.useFakeTimers();
    try {
      db.trackPendingRequest("m-c", "p3", undefined, true); // A's own idle timer arms
      db.trackPendingRequest("m-c", "p3", undefined, true); // B's own idle timer arms
      db.trackPendingRequest("m-c", "p3", undefined, false); // A finishes; B still in flight
      await vi.advanceTimersByTimeAsync(61_000);
      // B's per-request idle timer is still armed well past the old 60s window
      const stillActive = await db.getActiveRequests();
      expect(stillActive.activeRequests.find((a) => a.provider === "p3")?.count).toBe(1);
      await vi.advanceTimersByTimeAsync(IDLE + 1);
      const { activeRequests } = await db.getActiveRequests();
      expect(activeRequests.find((a) => a.provider === "p3")).toBeUndefined();
    } finally {
      vi.useRealTimers();
      db.trackPendingRequest("m-c", "p3", undefined, false);
    }
  });

  // Regression: getUsageStats built activeRequests from byAccount only while
  // the SSE quick push used getActiveRequests (with the byModel free fallback).
  // Every "update" event therefore delivered two contradictory SSE messages,
  // flapping the topology's active set so its 60s force-stop never settled.
  it("getUsageStats agrees with getActiveRequests on activeRequests", async () => {
    db.trackPendingRequest("mimo-v2.5-free", "opencode", undefined, true);
    try {
      const quick = await db.getActiveRequests();
      const full = await db.getUsageStats("24h");
      expect(full.activeRequests.find((a) => a.provider === "opencode")).toBeDefined();
      expect(full.activeRequests).toEqual(quick.activeRequests);
    } finally {
      db.trackPendingRequest("mimo-v2.5-free", "opencode", undefined, false);
    }
  });

  // M1 regression: the force-stop timeout must delete the connection-scoped
  // slice AND the emptied byAccount parent object (not leave a {key: 0} shell).
  it("force-stop deletes the connection slice and the emptied parent account", async () => {
    vi.useFakeTimers();
    try {
      db.trackPendingRequest("m-d", "p4", "conn-9", true);
      await vi.advanceTimersByTimeAsync(IDLE + 1);
      const full = await db.getUsageStats("24h");
      expect(full.pending.byModel["m-d (p4)"]).toBeUndefined();
      expect(full.pending.byAccount["conn-9"]).toBeUndefined();
      expect(await db.getActiveRequests()).toMatchObject({ activeRequests: [] });
    } finally {
      vi.useRealTimers();
      db.trackPendingRequest("m-d", "p4", "conn-9", false);
    }
  });

  // M1 regression: two accounts sharing one modelKey — each request's idle
  // timer cleans only its OWN slice. The surviving sibling's byAccount row
  // (and its byModel count) must not be collateral damage before the sibling's
  // own deadline fires.
  it("force-stop cleans slices per connection without collateral damage", async () => {
    vi.useFakeTimers();
    try {
      db.trackPendingRequest("m-e", "p5", "conn-a", true);
      await vi.advanceTimersByTimeAsync(30_000); // stagger: conn-b starts later
      db.trackPendingRequest("m-e", "p5", "conn-b", true);
      await vi.advanceTimersByTimeAsync(IDLE - 30_000 + 1); // conn-a's deadline reached
      const full = await db.getUsageStats("24h");
      expect(full.pending.byAccount["conn-a"]).toBeUndefined();
      expect(full.pending.byModel["m-e (p5)"]).toBe(1); // conn-b survives A's cleanup
      const { activeRequests } = await db.getActiveRequests();
      expect(activeRequests.filter((a) => a.provider === "p5")).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(30_000); // conn-b deadline reached
      const after = await db.getUsageStats("24h");
      expect(after.pending.byAccount["conn-b"]).toBeUndefined();
      expect(after.pending.byModel["m-e (p5)"]).toBeUndefined();
    } finally {
      vi.useRealTimers();
      db.trackPendingRequest("m-e", "p5", "conn-a", false);
      db.trackPendingRequest("m-e", "p5", "conn-b", false);
    }
  });

  // H1 regression: release is idempotent — a double finish (flush + client
  // disconnect racing) must not underflow the shared counter into the
  // sibling's slot and strand it with no safety timer.
  it("release token absorbs a double finish without eating the sibling slot", async () => {
    vi.useFakeTimers();
    try {
      const handleA = db.trackPendingRequest("m-f", "p6", undefined, true);
      const handleB = db.trackPendingRequest("m-f", "p6", undefined, true);
      handleA.finish();
      handleA.finish(); // double finish — must be a no-op
      const during = await db.getActiveRequests();
      expect(during.activeRequests.find((a) => a.provider === "p6")?.count).toBe(1);
      handleB.finish();
      const after = await db.getActiveRequests();
      expect(after.activeRequests.find((a) => a.provider === "p6")).toBeUndefined();
      // No lingering timer may resurrect the entry later.
      await vi.advanceTimersByTimeAsync(IDLE + 1);
      expect((await db.getActiveRequests()).activeRequests).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  // A finish arriving after the force-stop already deleted the slice must not
  // resurrect it or drive any counter negative.
  it("late finish after force-stop does not resurrect the entry", async () => {
    vi.useFakeTimers();
    try {
      const handle = db.trackPendingRequest("m-g", "p7", undefined, true);
      await vi.advanceTimersByTimeAsync(IDLE + 1);
      handle.finish(); // late finish after the idle force-stop — must be a no-op
      const full = await db.getUsageStats("24h");
      expect(full.pending.byModel["m-g (p7)"]).toBeUndefined();
      expect(full.activeRequests).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  // Finish-without-start on an empty key must stay a no-op (no phantom
  // entries, no negative counts).
  it("finish-without-start leaves no phantom entries", async () => {
    db.trackPendingRequest("m-x", "px", undefined, false);
    const { activeRequests } = await db.getActiveRequests();
    expect(activeRequests).toEqual([]);
    const full = await db.getUsageStats("24h");
    expect(full.pending.byModel["m-x (px)"]).toBeUndefined();
    expect(full.pending.byAccount).toEqual({});
  });

  // A finish that arrives without the connectionId the start carried must
  // still self-heal: the start-armed timer (different timerKey) survives the
  // finish and deletes the orphaned byAccount slice at the deadline.
  it("start/finish connectionId mismatch self-heals via the start timer", async () => {
    vi.useFakeTimers();
    try {
      db.trackPendingRequest("m-h", "p8", "conn-c", true);
      db.trackPendingRequest("m-h", "p8", undefined, false); // finish without the conn — no group, no-op
      const full = await db.getUsageStats("24h");
      expect(full.pending.byModel["m-h (p8)"]).toBe(1);
      expect(full.pending.byAccount["conn-c"]?.["m-h (p8)"]).toBe(1); // orphaned slice
      await vi.advanceTimersByTimeAsync(IDLE + 1);
      const after = await db.getUsageStats("24h");
      expect(after.pending.byAccount["conn-c"]).toBeUndefined();
    } finally {
      vi.useRealTimers();
      db.trackPendingRequest("m-h", "p8", "conn-c", false);
    }
  });
});
