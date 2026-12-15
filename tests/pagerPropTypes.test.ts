// The props of UiListPager as vue-tsc sees them: numbered pages require total, sizes, page and size; "more" does not.
// The proof is in the types: a wrong `true` / `false` below fails `vue-tsc`, not the test run.
import { describe, expect, it } from "vitest";

import { UiListPager } from "../src";

type PagerProps = InstanceType<typeof UiListPager>["$props"];
type Accepts<P> = P extends PagerProps ? true : false;

interface Numbered {
  total: number;
  sizes: number[];
  page: number;
  size: number;
}

describe("UiListPager prop types", () => {
  it("requires total, sizes, page and size in numbered mode", () => {
    const accepted: [Accepts<Numbered>, Accepts<Numbered & { mode: "pages" }>, Accepts<{ mode: "more" }>] = [true, true, true];
    const rejected: [
      Accepts<Omit<Numbered, "total">>,
      Accepts<Omit<Numbered, "sizes">>,
      Accepts<Omit<Numbered, "page">>,
      Accepts<Omit<Numbered, "size">>,
      Accepts<{ mode: "pages" }>,
    ] = [false, false, false, false, false];
    expect(accepted).not.toContain(false);
    expect(rejected).not.toContain(true);
  });
});
