// Built-in practice tests of UiIcon: what every consumer gets by using it.
import { afterEach, describe, expect, it } from "vitest";

import { UiIcon, uiIconSetKey } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

const PATH = "M8 8h12v12H8z";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

describe("UiIcon", () => {
  it("draws a path, decorative and never focusable", async () => {
    const icon = mountAttached(UiIcon, { props: { path: PATH } });
    expect(icon.get("path").attributes("d")).toBe(PATH);
    expect(icon.attributes("aria-hidden")).toBe("true");
    expect(icon.attributes("role")).toBeUndefined();
    expect(icon.attributes("focusable")).toBe("false");
    expect((await runAxe(icon.element)).violations).toEqual([]);
  });

  it("takes a name of the provided set, and draws nothing for an unknown one", () => {
    const global = { provide: { [uiIconSetKey as symbol]: { copy: PATH } } };
    expect(mountAttached(UiIcon, { props: { name: "copy" }, global }).get("path").attributes("d")).toBe(PATH);
    for (const name of ["missing", "toString"]) {
      expect(mountAttached(UiIcon, { props: { name }, global }).get("path").attributes("d")).toBeUndefined();
    }
  });

  it("is an image with a name when labelled", async () => {
    const icon = mountAttached(UiIcon, { props: { path: PATH, label: "Copy" } });
    expect(icon.attributes("role")).toBe("img");
    expect(icon.attributes("aria-label")).toBe("Copy");
    expect(icon.attributes("aria-hidden")).toBeUndefined();
    expect((await runAxe(icon.element)).violations).toEqual([]);
  });

  it("takes a size and a stroke", () => {
    const plain = mountAttached(UiIcon, { props: { path: PATH } });
    expect([plain.attributes("width"), plain.attributes("height"), plain.attributes("stroke-width")]).toEqual(["1.25rem", "1.25rem", "2"]);
    const big = mountAttached(UiIcon, { props: { path: PATH, size: "3rem", stroke: 1.5 } });
    expect([big.attributes("width"), big.attributes("height"), big.attributes("stroke-width")]).toEqual(["3rem", "3rem", "1.5"]);
  });
});
