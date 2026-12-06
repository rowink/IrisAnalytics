import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "overview",
    component: () => import("@/pages/OverviewPage.vue")
  },
  {
    path: "/settings/:tab(general|tools|interface|check|appearance|security|about)?",
    name: "settings",
    component: () => import("@/pages/SettingsPage.vue")
  },
  {
    path: "/:id/analytics/:type(ip|ua)",
    name: "analytics-detail",
    component: () => import("@/pages/AnalyticsDetailPage.vue")
  },
  {
    path: "/:id",
    name: "detail",
    component: () => import("@/pages/DetailPage.vue")
  },
  {
    path: "/login",
    name: "login",
    component: () => import("@/pages/LoginPage.vue")
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/"
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});

export default router;
