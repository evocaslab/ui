import { expect, test } from "@playwright/test";

import { example, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

for (const mode of ["toggle", "armed"] as const) {
  test(`diag chooser ${mode}`, async ({ page }) => {
    test.setTimeout(600_000);
    await page.clock.install();
    let armed = 0;
    if (mode === "armed") page.on("filechooser", () => (armed += 1));
    await open(page, "file-input");
    const files = example(page, "FileInputExample").locator(".ui-files").first();
    const choose = files.getByRole("button", { name: "Choose files" });
    await choose.focus();
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { diag: seen });
      for (const type of ["keydown", "keyup", "click"])
        document.addEventListener(type, (e) => seen.push(`${type}:${(e.target as Element).tagName}:${String(navigator.userActivation.isActive)}`), true);
    });
    const lost: string[] = [];
    let trials = 0;
    for (let round = 0; round < 150 && lost.length <= 5; round += 1) {
      for (const key of ["Enter", "Space"]) {
        await page.evaluate(() => (window as unknown as { diag: string[] }).diag.splice(0));
        const before = armed;
        const chooser = mode === "toggle" ? page.waitForEvent("filechooser", { timeout: 3000 }).then(() => true, () => false) : null;
        await page.keyboard.press(key);
        const got = chooser
          ? await chooser
          : await expect.poll(() => armed, { timeout: 3000 }).toBeGreaterThan(before).then(() => true, () => false);
        trials += 1;
        if (!got) lost.push(`${String(round)} ${key} ${(await page.evaluate(() => (window as unknown as { diag: string[] }).diag)).join(" ")}`);
      }
    }
    console.log(`DIAG ${mode} trials=${String(trials)} lost=${String(lost.length)} ${lost.join(" | ")}`);
  });
}

test("diag rows", async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 610, height: 900 });
  const cdp = await page.context().newCDPSession(page);
  await open(page, "list-table");
  const box = example(page, "ListTableExample").locator(".ui-list__scroll");
  await cdp.send("Debugger.enable");
  let hung = "";
  for (let round = 0; round < 30 && hung === ""; round += 1) {
    await box.focus();
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, box);
    const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowDown", "ArrowUp", ...Array<string>(25).fill("j"), "k", ...Array<string>(25).fill("k")];
    for (const key of keys) {
      const press = page.keyboard.press(key).then(() => true);
      const ok = await Promise.race([press, new Promise<boolean>((r) => setTimeout(() => r(false), 10_000))]);
      if (ok) continue;
      const paused = new Promise<string>((r) =>
        cdp.once("Debugger.paused", (p) =>
          r(p.callFrames.map((f) => `${f.functionName}@${String(f.location.lineNumber)}:${String(f.location.columnNumber)}`).join(" < ")),
        ),
      );
      void cdp.send("Debugger.pause").catch(() => undefined);
      const stack = await Promise.race([paused, new Promise<string>((r) => setTimeout(() => r("no pause answer"), 10_000))]);
      hung = `round ${String(round)} key ${key} stack: ${stack || "(empty)"}`;
      break;
    }
  }
  console.log(`DIAG rows ${hung || "no hang"}`);
});
