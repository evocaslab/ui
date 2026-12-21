// Scan every demo page at 4 configs; report overflow, misaligned siblings, icon size mismatch. Run from the worktree.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const slugs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = process.argv[3];
const browser = await chromium.launch();
const results = [];
for (const [w, h] of [[1280, 800], [360, 740]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((t) => localStorage.setItem("ui-demo.theme.v1", t), theme);
    const page = await ctx.newPage();
    for (const slug of slugs) {
      await page.goto(`http://localhost:5871/#/${slug}`);
      await page.locator(".v-main").waitFor();
      await page.waitForTimeout(400);
      const found = await page.evaluate(() => {
        const issues = [];
        const de = document.documentElement;
        if (de.scrollWidth > de.clientWidth + 1) issues.push(`page-overflow-x ${de.scrollWidth}>${de.clientWidth}`);
        const sel = "button, input:not([type=hidden]), select, [role=button], .v-btn, a.v-btn, .v-field, [role=combobox]";
        const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const main = document.querySelector(".v-main");
        const els = [...main.querySelectorAll(sel)].filter(vis);
        const desc = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}"${(e.getAttribute("aria-label") || e.textContent || e.value || "").trim().slice(0, 20)}"`;
        // controls past viewport right edge (not inside scrollable ancestors)
        for (const e of els) {
          const r = e.getBoundingClientRect();
          if (r.right > de.clientWidth + 1) {
            let p = e.parentElement, scrolled = false;
            while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if ((o === "auto" || o === "scroll" || o === "hidden") && p.scrollWidth > p.clientWidth) { scrolled = true; break; } p = p.parentElement; }
            if (!scrolled) issues.push(`clipped-right ${desc(e)} right=${Math.round(r.right)}`);
          }
        }
        // sibling rows: same parent, on one visual row (vertical overlap), centres differ by 0.6..8px
        const byParent = new Map();
        for (const e of els) { const p = e.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(e); }
        for (const [p, list] of byParent) {
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i].getBoundingClientRect(), b = list[j].getBoundingClientRect();
            if (a.height < 16 || b.height < 16) continue;
            const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (overlap < Math.min(a.height, b.height) * 0.5) continue;
            const dc = Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
            if (dc > 0.6 && dc < 10 && !list[i].contains(list[j]) && !list[j].contains(list[i])) issues.push(`uneven-centre ${dc.toFixed(1)}px ${desc(list[i])} vs ${desc(list[j])}`);
          }
        }
        // icons in the same parent differing in size
        const icons = [...main.querySelectorAll("svg, .v-icon")].filter(vis);
        const byP = new Map();
        for (const i of icons) { const p = i.parentElement; if (!byP.has(p)) byP.set(p, []); byP.get(p).push(i); }
        for (const [, list] of byP) if (list.length > 1) { const sizes = new Set(list.map((i) => Math.round(i.getBoundingClientRect().width))); if (sizes.size > 1) issues.push(`icon-size-mix ${[...sizes].join("/")} in ${desc(list[0].parentElement)}`); }
        // text overflowing its own box
        for (const e of els) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "visible" && e.children.length === 0 && e.tagName !== "INPUT") issues.push(`text-overflow ${desc(e)} ${e.scrollWidth}>${e.clientWidth}`);
        return [...new Set(issues)];
      });
      if (found.length) results.push({ slug, w, theme, found });
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(out, JSON.stringify(results, null, 1));
console.log("pages with findings:", results.length);
