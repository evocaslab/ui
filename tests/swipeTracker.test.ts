import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SwipeTracker, type SwipeDirection } from "../src";

function setup(canMove: (d: SwipeDirection) => boolean = () => true) {
  const log = {
    drags: [] as number[],
    commits: [] as SwipeDirection[],
    cancels: 0,
    taps: [] as string[],
    longs: 0,
  };
  const tracker = new SwipeTracker({
    canMove,
    onDrag: (o) => log.drags.push(o),
    onCommit: (d) => log.commits.push(d),
    onCancel: () => (log.cancels += 1),
    onTap: (z) => log.taps.push(z),
    onLongPress: () => (log.longs += 1),
  });
  return { tracker, log };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("SwipeTracker", () => {
  it("follows the finger in a horizontal drag", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 100, y: 50, t: 0 });
    tracker.move({ x: 70, y: 52, t: 50 });
    tracker.move({ x: 40, y: 52, t: 100 });
    expect(log.drags).toEqual([-30, -60]);
  });

  it("commits a far drag in the direction it went", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 300, y: 50, t: 0 });
    tracker.move({ x: 100, y: 50, t: 600 });
    tracker.up({ x: 100, y: 50, t: 1200 }, 400);
    expect(log.commits).toEqual(["next"]);
    tracker.down({ x: 100, y: 50, t: 2000 });
    tracker.move({ x: 300, y: 50, t: 2600 });
    tracker.up({ x: 300, y: 50, t: 3200 }, 400);
    expect(log.commits).toEqual(["next", "previous"]);
  });

  it("commits a short but fast flick", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 200, y: 50, t: 0 });
    tracker.move({ x: 160, y: 50, t: 40 });
    tracker.up({ x: 160, y: 50, t: 60 }, 800);
    expect(log.commits).toEqual(["next"]);
  });

  it("springs back a short slow drag", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 200, y: 50, t: 0 });
    tracker.move({ x: 170, y: 50, t: 400 });
    tracker.up({ x: 170, y: 50, t: 800 }, 800);
    expect(log.commits).toEqual([]);
    expect(log.cancels).toBe(1);
  });

  it("shows only 30 % of the drag where there is nothing further, and never commits it", () => {
    const { tracker, log } = setup((d) => d !== "previous");
    tracker.down({ x: 100, y: 50, t: 0 });
    tracker.move({ x: 300, y: 50, t: 100 });
    expect(log.drags).toEqual([60]);
    tracker.up({ x: 300, y: 50, t: 150 }, 400);
    expect(log.commits).toEqual([]);
    expect(log.cancels).toBe(1);
  });

  it("leaves a vertical move to the browser", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 100, y: 50, t: 0 });
    tracker.move({ x: 104, y: 120, t: 50 });
    tracker.move({ x: 250, y: 160, t: 100 });
    tracker.up({ x: 250, y: 160, t: 150 }, 400);
    expect(log.drags).toEqual([]);
    expect(log.commits).toEqual([]);
    expect(log.taps).toEqual([]);
  });

  it("reads a tap in the left, middle and right third", () => {
    const { tracker, log } = setup();
    for (const x of [20, 200, 380]) {
      tracker.down({ x, y: 10, t: 0 });
      tracker.up({ x, y: 10, t: 40 }, 400);
    }
    expect(log.taps).toEqual(["previous", "center", "next"]);
  });

  it("fires a long press once, and the release after it is not a tap", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 200, y: 10, t: 0 });
    vi.advanceTimersByTime(600);
    expect(log.longs).toBe(1);
    tracker.up({ x: 200, y: 10, t: 600 }, 400);
    expect(log.taps).toEqual([]);
  });

  it("does not long-press once the pointer moved", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 200, y: 10, t: 0 });
    tracker.move({ x: 150, y: 10, t: 100 });
    vi.advanceTimersByTime(600);
    expect(log.longs).toBe(0);
  });

  it("cancels a drag the browser took away", () => {
    const { tracker, log } = setup();
    tracker.down({ x: 200, y: 10, t: 0 });
    tracker.move({ x: 100, y: 10, t: 100 });
    tracker.cancel();
    expect(log.cancels).toBe(1);
    expect(log.commits).toEqual([]);
  });

  it("moves on a sideways wheel once per cooldown and ignores a vertical one", () => {
    const { tracker, log } = setup();
    expect(tracker.wheel({ x: 2, y: 80, t: 0 }, 400)).toBe(false);
    expect(tracker.wheel({ x: 60, y: 4, t: 1000 }, 400)).toBe(true);
    expect(tracker.wheel({ x: 60, y: 4, t: 1100 }, 400)).toBe(false);
    expect(tracker.wheel({ x: -60, y: 4, t: 1600 }, 400)).toBe(true);
    expect(log.commits).toEqual(["next", "previous"]);
  });
});
