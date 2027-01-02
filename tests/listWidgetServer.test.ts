// @vitest-environment node
// UiListWidget where there is no document. An own file: jsdom does not let a test take `document` away.
import { afterEach, expect, it, vi } from "vitest";
import { createSSRApp, defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { renderToString } from "vue/server-renderer";

import { useListWidget } from "../src/lists/useListWidget";
import UiListWidget from "../src/UiListWidget.vue";

afterEach(() => {
  vi.useRealTimers();
});

it("renders on a server, with the time of its rows", async () => {
  // The clock of the times ticks; on a server nothing would stop it.
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  expect(typeof document).toBe("undefined");
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/items", component: { render: () => null } }] });
  const Page = defineComponent({
    setup() {
      const list = useListWidget(
        { id: "test.server", rowId: (row: { id: string }) => row.id, columns: [{ key: "id", label: "Number" }] },
        { source: { rows: ref([{ id: "41" }]), total: ref(1), updatedAt: ref(Date.UTC(2027, 0, 1)) } },
      );
      return () => h(UiListWidget, { title: "Waiting", list, to: "/items" });
    },
  });
  const html = await renderToString(createSSRApp(Page).use(router));
  expect(html).toContain("41");
  expect(html).toContain("Updated ");
});
