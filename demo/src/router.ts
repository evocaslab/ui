import { createRouter, createWebHashHistory, type Router, type RouterHistory } from "vue-router";

import { pages } from "../registry";
import DemoPage from "./DemoPage.vue";
import HomePage from "./HomePage.vue";
import NotFoundPage from "./NotFoundPage.vue";

/** Hash history keeps `#/<slug>` deep links working on any static host. */
export function createDemoRouter(history: RouterHistory = createWebHashHistory()): Router {
  return createRouter({
    history,
    routes: [
      { path: "/", component: HomePage, meta: { title: "Components" } },
      ...pages.map((page) => ({
        path: `/${page.slug}`,
        component: DemoPage,
        props: { page },
        meta: { title: page.title },
      })),
      { path: "/:rest(.*)*", component: NotFoundPage, meta: { title: "Page not found" } },
    ],
  });
}
