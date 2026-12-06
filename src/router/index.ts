import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "overview",
    component: () => import("@/pages/OverviewPage.vue")
  },
  {
    path: "/settings",
    name: "settings",
    component: () => import("@/layouts/SettingsLayout.vue"),
    redirect: "/settings/general",
    meta: { settings: true },
    children: [
      {
        path: "general",
        name: "settings-general",
        component: () => import("@/pages/settings/GeneralPage.vue")
      },
      {
        path: "tools",
        name: "settings-tools",
        component: () => import("@/pages/settings/ToolsPage.vue")
      },
      {
        path: "check",
        name: "settings-check",
        component: () => import("@/pages/settings/CheckPage.vue")
      },
      {
        path: "interface",
        name: "settings-interface",
        component: () => import("@/pages/settings/InterfacePage.vue")
      },
      {
        path: "appearance",
        name: "settings-appearance",
        component: () => import("@/pages/settings/AppearancePage.vue")
      },
      {
        path: "security",
        name: "settings-security",
        component: () => import("@/pages/settings/SecurityPage.vue")
      },
      {
        path: "about",
        name: "settings-about",
        component: () => import("@/pages/settings/AboutPage.vue")
      },
      {
        path: ":tab(.*)",
        redirect: "/settings/general"
      }
    ]
  },
  {
    path: "/:id/analytics/:type(ip|ua)",
    name: "analytics-detail",
    component: () => import("@/pages/analytics/AnalyticsDetailPage.vue")
  },
  {
    path: "/:id",
    name: "analytics",
    component: () => import("@/pages/analytics/AnalyticsPage.vue")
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
