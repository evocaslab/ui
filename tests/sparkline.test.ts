import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiSparkline } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const mount = (values: (number | null)[], format?: (value: number) => string) =>
  mountAttached(UiSparkline, {
    props: { label: "Orders per day", points: values.map((value, index) => ({ label: `day ${index + 1}`, value })), format },
    global: { plugins: [vuetify()] },
  });

const drawn = (wrapper: ReturnType<typeof mount>, part: string): string[] =>
  wrapper.findAll(`.ui-sparkline__${part}`).map((path) => path.attributes("d") ?? "");

describe("UiSparkline", () => {
  it("breaks the line at a missing value and says so in the table, not 0", () => {
    const wrapper = mount([1, 2, null, 3, 4]);
    expect(drawn(wrapper, "line")).toHaveLength(2);
    expect(wrapper.findAll("td").map((cell) => cell.text())).toEqual(["1", "2", "no data", "3", "4"]);
  });

  it("draws a point between two gaps, and the last value, as dots", () => {
    const wrapper = mount([null, 5, null, 1, 2, null]);
    expect(drawn(wrapper, "line")).toHaveLength(1);
    expect(drawn(wrapper, "dot")).toHaveLength(2);
  });

  it("scales from the lowest to the highest value, and centres a flat line", () => {
    expect(drawn(mount([0, 10]), "line")).toEqual(["M2.00 22.00 L98.00 2.00"]);
    expect(drawn(mount([7, 7]), "line")).toEqual(["M2.00 12.00 L98.00 12.00"]);
  });

  it("draws nothing without data", () => {
    const wrapper = mount([null, null]);
    expect(wrapper.findAll("path")).toHaveLength(0);
    expect(wrapper.findAll("td").map((cell) => cell.text())).toEqual(["no data", "no data"]);
  });

  it("hides the picture, names the table and formats values, with no axe violations", async () => {
    const wrapper = mount([1000, null], (value) => `${value} €`);
    expect(wrapper.find("svg").attributes("aria-hidden")).toBe("true");
    expect(wrapper.find("caption").text()).toBe("Orders per day");
    expect(wrapper.find("td").text()).toBe("1000 €");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
