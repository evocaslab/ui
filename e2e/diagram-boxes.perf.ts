// Diagram performance measure (docs/design/page-layouts.md section 4): a picture of 200 boxes on a phone (390 px, 4x
// slower CPU) gets its controls and answers a tap, a step, a zoom and an arrow key. Not in the gate, as the other
// `*.perf.ts` files; run with `just q-perf`. The picture is drawn here and put in place of the demo's one.
import { loadavg } from "node:os";

import { expect, test } from "@playwright/test";

const COLUMNS = 20;
const ROWS = 10;

interface Timings {
  boxes: number;
  mountMs: number;
  selectMs: number;
  stepMs: number;
  zoomMs: number;
  walkMs: number;
}

test("a diagram of 200 boxes: controls, tap, step, zoom and arrow key (phone, 4x slower CPU)", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/diagram");
  await expect(page.locator(".ui-dg-view svg[data-atlas]").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  const timings = await page.evaluate(
    async ({ columns, rows }): Promise<Timings> => {
      const boxes: string[] = [];
      const lines: string[] = [];
      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rows; row += 1) {
          const x = column * 180;
          const y = row * 80;
          const id = `n${String(column * rows + row)}`;
          boxes.push(
            `<g class="node" data-id="${id}"><title>Box ${id}</title><desc>Invented.</desc>` +
              `<rect x="${String(x)}" y="${String(y)}" width="140" height="60" fill="none" stroke="currentColor"/>` +
              `<text x="${String(x + 70)}" y="${String(y + 36)}" text-anchor="middle">${id}</text></g>`,
          );
          if (column + 1 === columns) continue;
          // Straight on, and one row down: two lines from each box.
          for (const next of [row, (row + 1) % rows]) {
            lines.push(
              `<g class="edge" data-from="${id}" data-to="n${String((column + 1) * rows + next)}">` +
                `<path d="M${String(x + 140)},${String(y + 30)} L${String(x + 180)},${String(next * 80 + 30)}" fill="none" stroke="currentColor"/></g>`,
            );
          }
        }
      }
      const template = document.createElement("template");
      template.innerHTML = `<svg data-atlas="perf" viewBox="0 0 ${String(columns * 180)} ${String(rows * 80)}" role="img" aria-label="200 boxes">${lines.join("")}${boxes.join("")}</svg>`;

      const painted = (): Promise<void> =>
        new Promise((done) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              done();
            });
          });
        });
      const timed = async (act: () => void): Promise<number> => {
        const start = performance.now();
        act();
        await painted();
        return performance.now() - start;
      };
      const need = <T extends Element>(selector: string): T => {
        const found = document.querySelector<T>(selector);
        if (found === null) throw new Error(`nothing matches ${selector}`);
        return found;
      };
      const click = (element: Element): void => {
        element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      };

      const view = need(".ui-dg-view");
      const mountMs = await timed(() => {
        view.replaceWith(template.content);
      });
      const box = need<SVGElement>('[data-id="n50"][role="button"]');
      const selectMs = await timed(() => {
        click(box);
      });
      // Focusing a box and pressing Right are two actions (light and describe the box, then move on), timed together.
      const walkMs = await timed(() => {
        box.focus();
        box.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
      });
      const host = need(".ui-dg");
      const stepMs = await timed(() => {
        click(need('.ui-dg button[data-dg="next"]'));
      });
      const zoomMs = await timed(() => {
        click(need('.ui-dg button[data-dg="zoom-in"]'));
      });
      return { boxes: host.querySelectorAll(".ui-dg-node").length, mountMs, selectMs, stepMs, zoomMs, walkMs };
    },
    { columns: COLUMNS, rows: ROWS },
  );

  const load = loadavg()[0] ?? Number.NaN;
  const slowest = Math.max(timings.selectMs, timings.stepMs, timings.zoomMs, timings.walkMs);
  const single = Math.max(timings.selectMs, timings.stepMs, timings.zoomMs);
  // One action under 200 ms; focus plus arrow is two.
  const budget = timings.mountMs < 1000 && single < 200 && timings.walkMs < 400 ? "within budget" : "OVER BUDGET";
  console.log(
    `PERF diagram-200-phone: mount=${timings.mountMs.toFixed(0)}ms select=${timings.selectMs.toFixed(0)}ms ` +
      `walk=${timings.walkMs.toFixed(0)}ms step=${timings.stepMs.toFixed(0)}ms zoom=${timings.zoomMs.toFixed(0)}ms ` +
      `load=${load.toFixed(1)} (${budget})`,
  );

  expect(timings.boxes).toBe(COLUMNS * ROWS);
  expect(timings.mountMs).toBeLessThan(5000);
  expect(slowest).toBeLessThan(2000);
});
