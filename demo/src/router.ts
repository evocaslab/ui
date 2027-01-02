import { createRouter, createWebHashHistory, type Router, type RouterHistory, type RouterScrollBehavior } from "vue-router";

import { pages } from "../registry";
import { guides } from "../site";
import BrandKitsPage from "./BrandKitsPage.vue";
import ChangelogPage from "./ChangelogPage.vue";
import DemoPage from "./DemoPage.vue";
import { fullPages } from "./fullPages";
import GettingStartedPage from "./GettingStartedPage.vue";
import HomePage from "./HomePage.vue";
import NotFoundPage from "./NotFoundPage.vue";

/**
 * Back and forward return to where the reader was; a new page starts at its top; `#/<slug>#<id>` scrolls to that
 * section (the section headings carry ids).
 */
export function scrollTarget(
  hash: string,
  saved: { left: number; top: number } | null,
): { left: number; top: number } | { el: string } | { top: number } {
  if (saved) return saved;
  if (hash !== "") return { el: hash };
  return { top: 0 };
}

const scrollBehavior: RouterScrollBehavior = (to, _from, savedPosition) => scrollTarget(to.hash, savedPosition);

/**
 * Hash history keeps `#/<slug>` deep links working on any static host: the public site is GitHub Pages, which has no
 * rewrite to `index.html`, so a path route would answer every deep link with a 404 status.
 */
export function createDemoRouter(history: RouterHistory = createWebHashHistory()): Router {
  return createRouter({
    history,
    scrollBehavior,
    routes: [
      { path: "/", component: HomePage, meta: { title: "Shared Vue components for apps" } },
      { path: `/${guides[0].slug}`, component: GettingStartedPage, meta: { title: guides[0].title } },
      { path: `/${guides[1].slug}`, component: BrandKitsPage, meta: { title: guides[1].title } },
      { path: `/${guides[2].slug}`, component: ChangelogPage, meta: { title: guides[2].title } },
      ...pages.map((page) => ({
        path: `/${page.slug}`,
        component: DemoPage,
        props: { page },
        meta: { title: page.title },
      })),
      ...fullPages.map((page) =>
        page.slug === "listdetail"
          ? { path: `/full/${page.slug}/:id?`, component: page.load, meta: { title: page.title, bare: true } }
          : { path: `/full/${page.slug}`, component: page.load, meta: { title: page.title, bare: true } },
      ),
      // omma:ignore web-regex-nested-quantifier a vue-router catch-all path pattern, not a regular expression run on input
      { path: "/:rest(.*)*", component: NotFoundPage, meta: { title: "Page not found" } },
    ],
  });
}
