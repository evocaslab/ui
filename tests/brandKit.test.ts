import { describe, expect, it } from "vitest";

import { brandKit } from "../src/brandKit";

describe("brandKit", () => {
  it("names a file by its last part, with either separator", () => {
    expect(brandKit({ "C:\\app\\brand\\mark.svg": "/a", "../brand/lockup.svg": "/b" })).toEqual({ mark: "/a", lockup: "/b" });
  });
});
