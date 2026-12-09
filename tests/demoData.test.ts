// The demo's data boundary (demo/data/): the `?data=` switch, and the worst-case fixture against its catalogue
// (docs/worst-case-data.md).
import { describe, expect, it } from "vitest";

import { dataFor, dataMode } from "../demo/data";
import { sample } from "../demo/data/sample";
import { COUNTS, NAMES, worst } from "../demo/data/worst";

describe("dataMode", () => {
  it("reads worst, empty and one; anything else is the sample", () => {
    expect(dataMode("?data=worst")).toBe("worst");
    expect(dataMode("?x=1&data=empty")).toBe("empty");
    expect(dataMode("?data=one")).toBe("one");
    expect(dataMode("")).toBe("sample");
    expect(dataMode("?data=WORST")).toBe("sample");
    expect(dataMode("?data=")).toBe("sample");
  });
});

describe("dataFor", () => {
  it("empty clears every list and keeps only the account name", () => {
    const data = dataFor("empty");
    for (const list of [data.tickets, data.tasks, data.places, data.people, data.orders, data.stats]) expect(list).toEqual([]);
    expect(data.account).toEqual({ name: sample.account.name });
  });

  it("one keeps the first sample record of every list", () => {
    const data = dataFor("one");
    expect(data.tickets).toEqual(sample.tickets.slice(0, 1));
    expect(data.places).toEqual(sample.places.slice(0, 1));
    expect(data.stats).toHaveLength(1);
  });

  it("sample is the ordinary demo data the visual baselines were taken with", () => {
    expect(dataFor("sample")).toBe(sample);
    expect(sample.tickets).toHaveLength(1000);
    expect(sample.places.map((place) => place.name)).toEqual(["Kyiv", "Lviv", "Kraków", "Vienna"]);
    expect(sample.account).toEqual({ name: "Alex Example", email: "alex@example.com" });
  });
});

describe("the worst-case fixture", () => {
  it("has the shapes of the sample and a 1,000-row list", () => {
    expect(dataFor("worst")).toBe(worst);
    expect(worst.tickets).toHaveLength(1000);
    expect(new Set(worst.tickets.map((ticket) => ticket.id)).size).toBe(1000);
  });

  it("covers the Ukrainian plural counts 0, 1, 2, 5 and 21 across its lists", () => {
    expect(COUNTS).toEqual([0, 1, 2, 5, 21]);
    const sizes = new Set([dataFor("empty").places.length, dataFor("one").places.length, worst.orders.length, worst.people.length, worst.tasks.length, worst.places.length]);
    for (const count of COUNTS) expect(sizes).toContain(count);
  });

  it("holds a missing owner, a broken avatar and a long e-mail", () => {
    expect(NAMES).toContain("");
    expect(worst.tickets.some((ticket) => ticket.owner === "")).toBe(true);
    expect(worst.account.avatarUrl).toBe("./missing-avatar.png");
    expect((worst.account.email ?? "").length).toBeGreaterThan(100);
  });
});
