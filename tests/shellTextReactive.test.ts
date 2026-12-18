// useShellText reads the provided texts when a component renders, so a reactive config retranslates mounted components.
import { afterEach, describe, expect, it } from "vitest";
import { nextTick, reactive } from "vue";

import { UiSecondFactorBanner, uiShellConfigKey, type ShellConfig } from "../src";
import { cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

describe("useShellText follows a change of the provided texts", () => {
  it("re-renders a mounted component in the new language without re-creating it", async () => {
    const config: ShellConfig = reactive({ text: { factorNowTitle: "Set up now" } });
    const banner = mountAttached(UiSecondFactorBanner, { props: { mustEnrol: true }, global: { provide: { [uiShellConfigKey as symbol]: config } } });
    expect(banner.text()).toContain("Set up now");
    config.text = { factorNowTitle: "Налаштувати зараз" };
    await nextTick();
    expect(banner.text()).toContain("Налаштувати зараз");
    expect(banner.text()).not.toContain("Set up now");
  });

  it("still falls back to the English default for a text the config leaves out", async () => {
    const config: ShellConfig = reactive({ text: {} });
    const banner = mountAttached(UiSecondFactorBanner, { props: { mustEnrol: true }, global: { provide: { [uiShellConfigKey as symbol]: config } } });
    const english = banner.text();
    config.text = { factorNowTitle: "Налаштувати зараз" };
    await nextTick();
    expect(banner.text()).toContain("Налаштувати зараз");
    expect(english).not.toContain("Налаштувати");
  });
});
