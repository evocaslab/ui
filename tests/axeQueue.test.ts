// A case that times out leaves its axe run going; the next run must wait for it, not fail.
import { describe, expect, it } from "vitest";

import { runAxe, settleAxe } from "./helpers";

describe("runAxe", () => {
  it("queues a run started while another is still going", async () => {
    document.body.innerHTML = "<button>Save</button>";
    const results = await Promise.all([runAxe(document.body), runAxe(document.body)]);
    expect(results.map((result) => result.violations)).toEqual([[], []]);
  });

  it("keeps working after a failed run, and settles", async () => {
    document.body.innerHTML = "<button>Save</button>";
    const failed = runAxe(document.createElement("div"));
    const next = runAxe(document.body);
    await expect(failed).rejects.toThrow();
    await settleAxe();
    expect((await next).violations).toEqual([]);
  });
});
