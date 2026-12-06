<template>
  <section class="app" :class="{ 'app--fullscreen': route.name === 'login' || isSettingsPage }" @touchstart.passive="onSwipeStart" @touchend.passive="onSwipeEnd" @touchcancel.passive="onSwipeCancel">
    <!-- Fixed Header — hidden in login, hidden on desktop for settings (has own nav) -->
    <header v-if="route.name !== 'login'" :class="{ 'header--settings': isSettingsPage }">
      <div class="main">
        <div class="logo" @click="switchToOverview" :title="t('header.backToOverview')">
          <img class="header-logo" src="/image/moe.png" />
          <p>Iris</p>
        </div>
        <div class="header-actions">
          <button class="theme-toggle" @click="theme.toggle" :title="theme.isDark ? t('header.toggleLight') : t('header.toggleDark')">
            <Sun v-if="!theme.isDark" class="w-5 h-5" />
            <Moon v-else class="w-5 h-5" />
          </button>
          <button v-if="!isSettingsPage" class="icon-btn" @click="switchToSettings" :title="t('header.settings')">
            <Settings class="w-5 h-5" />
          </button>
        </div>
        <button class="mobile-menu-btn" @click="mobileMenuOpen = !mobileMenuOpen">
          <Menu class="w-5 h-5" />
        </button>
      </div>
    </header>

    <!-- App Layout (Sidebar + Main) — hidden in settings and login -->
    <template v-if="!isSettingsPage && route.name !== 'login'">
      <Sidebar :collapsed="sidebarCollapsed" :siteList="siteList" :activeSite="activeSite" :activeView="activeView" :mobileOpen="mobileMenuOpen" @toggle-collapse="sidebarCollapsed = !sidebarCollapsed" @select-overview="switchToOverview" @select-site="switchToDetail" @close-mobile="mobileMenuOpen = false" />

      <main :class="['app-main', { 'sidebar-closed': sidebarCollapsed }]">
        <router-view />
      </main>
    </template>

    <!-- Settings / Login — full page, no sidebar -->
    <router-view v-else />
  </section>

  <!-- Toaster -->
  <div class="z-[999999999]">
    <Toaster />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, provide } from "vue";
import { useRouter, useRoute } from "vue-router";
import { Menu, Sun, Moon, Settings } from "@lucide/vue";
import { Toaster } from "@/components/ui/toast";
import { useToast } from "@/components/ui/toast/use-toast";
import vh from "vh-plugin";

import { useThemeStore } from "@/stores/theme";
import { useSettingsStore } from "@/stores/settings";
import { useI18n } from "vue-i18n";
import { useMediaQuery } from "@vueuse/core";
import Sidebar from "@/components/Sidebar.vue";

const theme = useThemeStore();
const { t } = useI18n();
const router = useRouter();
const route = useRoute();

const { toast } = useToast();

// ── View State (route-derived) ──
const isSettingsPage = computed(() => route.matched.some((record) => record.meta.settings === true));
const activeView = computed<"overview" | "detail" | "settings">(() => {
  if (route.name === "overview") return "overview";
  if (isSettingsPage.value) return "settings";
  return "detail";
});
const activeSite = computed(() => (route.params.id as string) || "");
const sidebarCollapsed = ref(true);
const mobileMenuOpen = ref(false);

// ── Mobile: swipe right on a blank area to open the sidebar ──
const isMobile = useMediaQuery("(max-width: 768px)");
const SWIPE_THRESHOLD = 60;
const SWIPE_MAX_DURATION = 1000;
const NON_BLANK_SELECTOR = "button, a, input, textarea, select, label, canvas, svg, [contenteditable='true'], [role='button'], [role='link'], .nav-item, .drawer-overlay";

let swipeStartX = 0;
let swipeStartY = 0;
let swipeStartAt = 0;
let swipeTracking = false;

const isBlankTouch = (target: EventTarget | null): boolean => {
  const el = target as Element | null;
  if (!el || typeof el.closest !== "function") return false;
  return !el.closest(NON_BLANK_SELECTOR);
};

const onSwipeStart = (event: TouchEvent) => {
  swipeTracking = false;
  if (!isMobile.value || mobileMenuOpen.value || route.name === "login") return;
  if (event.touches.length !== 1) return;
  if (!isBlankTouch(event.target)) return;

  const touch = event.touches[0];
  swipeStartX = touch.clientX;
  swipeStartY = touch.clientY;
  swipeStartAt = Date.now();
  swipeTracking = true;
};

const onSwipeEnd = (event: TouchEvent) => {
  if (!swipeTracking) return;
  swipeTracking = false;

  const touch = event.changedTouches[0];
  if (!touch) return;
  if (Date.now() - swipeStartAt > SWIPE_MAX_DURATION) return;

  const deltaX = touch.clientX - swipeStartX;
  const deltaY = touch.clientY - swipeStartY;
  // 右滑：水平位移向右，且明显大于垂直位移
  if (deltaX >= SWIPE_THRESHOLD && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
    mobileMenuOpen.value = true;
  }
};

const onSwipeCancel = () => {
  swipeTracking = false;
};

const settings = useSettingsStore();
const validTimes = ["today", "1d", "week", "month", "7d", "30d", "60d", "90d"];
const timeValue = ref(validTimes.includes(settings.defaultTime) ? settings.defaultTime : "today");

// ── Sync settings.defaultTime → timeValue when default changes
watch(
  () => settings.defaultTime,
  (newVal) => {
    timeValue.value = validTimes.includes(newVal) ? newVal : "today";
  }
);

// ── Site List ──
interface SiteInfo {
  id: string;
  host: string;
}
const siteList = ref<SiteInfo[]>([]);

const fetchSiteList = async () => {
  try {
    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "list" })
    });
    const data = await res.json();
    if (data.code && data.code === 401) {
      router.push("/login");
      return [];
    }
    if (!data.success) {
      toast({ description: data.message, variant: "destructive" });
      return [];
    }
    return data.data as SiteInfo[];
  } catch (error) {
    console.log(error);
    return [];
  }
};

// ── Overview Data ──
interface SiteVisitData {
  views?: number | string;
  visitor?: number | string;
  visit?: number | string;
}

interface SiteEchartsItem {
  name: string;
  value: number | string;
  per?: string;
}

interface SiteOverviewEntry {
  id: string;
  host: string;
  visit: SiteVisitData;
  echarts: SiteEchartsItem[];
}

const overviewData = ref<Record<string, { visit: SiteVisitData; echarts: SiteEchartsItem[] }>>({});
const overviewLoading = ref(false);

const overviewSites = computed<SiteOverviewEntry[]>(() => {
  return siteList.value.map((site) => ({
    id: site.id,
    host: site.host,
    visit: overviewData.value[site.id]?.visit || {},
    echarts: overviewData.value[site.id]?.echarts || []
  }));
});

const fetchOverviewData = async () => {
  const sites = siteList.value;
  if (!sites.length) return;

  overviewLoading.value = true;
  vh.showLoading();

  try {
    const results = await Promise.all(
      sites.map(async (site) => {
        try {
          const [visitRes, echartsRes] = await Promise.all([
            fetch("/api", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ type: "visit", siteID: site.id, time: timeValue.value })
            }),
            fetch("/api", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ type: "echarts", siteID: site.id, time: timeValue.value })
            })
          ]);

          const visitData = await visitRes.json();
          const echartsData = await echartsRes.json();

          return {
            siteId: site.id,
            visit: visitData.success ? visitData.data : {},
            echarts: echartsData.success ? echartsData.data.views : []
          };
        } catch (err) {
          console.error(`Failed to fetch data for ${site.id}:`, err);
          return { siteId: site.id, visit: {}, echarts: [] };
        }
      })
    );

    const dataMap: Record<string, { visit: SiteVisitData; echarts: SiteEchartsItem[] }> = {};
    results.forEach((r) => {
      dataMap[r.siteId] = { visit: r.visit, echarts: r.echarts };
    });
    overviewData.value = dataMap;
  } finally {
    overviewLoading.value = false;
    vh.hideLoading();
  }
};

// ── Navigation ──
const switchToOverview = () => {
  router.push("/");
};

const switchToDetail = (siteId: string) => {
  router.push(`/${siteId}`);
};

const switchToSettings = () => {
  router.push("/settings");
};

// ── Initialize (declared early for provide) ──
const initialized = ref(false);

// ── Provide shared data for route components ──
provide("timeValue", timeValue);
provide("overviewSites", overviewSites);
provide("overviewLoading", overviewLoading);
provide("initialized", initialized);
provide("mobileMenuOpen", mobileMenuOpen);
provide("siteList", siteList);

// ── Watch timeValue changes → re-fetch overview ──
watch(timeValue, () => {
  if (route.name === "overview" && siteList.value.length > 0) {
    fetchOverviewData();
  }
});

// ── Watch route changes → re-fetch on navigation or after login redirect ──
watch(
  () => route.name,
  async (name) => {
    if (name === "overview" && siteList.value.length > 0) {
      await fetchOverviewData();
    }
    // If navigating to a protected page without data, re-initialize
    if (name && name !== "login" && siteList.value.length === 0) {
      await initializeApp();
    }
  }
);

const initializeApp = async () => {
  const sites = await fetchSiteList();
  if (sites.length > 0) {
    siteList.value = sites;
    if (route.name === "overview") {
      await fetchOverviewData();
    }
  }
  initialized.value = true;
};

onMounted(async () => {
  // Try loading data first — API returns 401 if password is required
  await initializeApp();
});
</script>

<style scoped>
@import "@/assets/index.less";

/* ── Layout overrides for sidebar ── */
.app-main {
  margin-left: 220px;
  padding: 16.66px 32px;
  transition: margin-left 0.2s ease;
  box-sizing: border-box;
  width: auto;
  max-width: none;
  height: auto;
  overflow-x: hidden;
  overflow-y: visible;
}

.app-main.sidebar-closed {
  margin-left: 52px;
}

.content-section {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

/* ── Settings full page override ── */
.settings-full-page {
  margin-left: 0 !important;
  width: 100%;
  max-width: none;
  box-sizing: border-box;
  min-height: calc(100vh - 56px);
}

/* ── Header action buttons (theme toggle + settings) ── */
.header-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.header-logo {
  user-select: none;
  point-event: none;
  user-drag: none;
  -webkit-user-drag: none;
}

.theme-toggle,
.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  border-radius: 8px;
  cursor: pointer;
  color: #52525b;
  transition:
    background 0.15s,
    color 0.15s;
}

.theme-toggle:hover,
.icon-btn:hover {
  background: #f4f4f5;
  color: #18181b;
}

:root.dark .theme-toggle,
:root.dark .icon-btn {
  color: #a1a1aa;
}

:root.dark .theme-toggle:hover,
:root.dark .icon-btn:hover {
  background: #27272a;
  color: #f4f4f5;
}

/* ── Mobile menu button (hidden on desktop) ── */
.mobile-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  border-radius: 8px;
  cursor: pointer;
  color: #52525b;
  transition:
    background 0.15s,
    color 0.15s;
}

.mobile-menu-btn:hover {
  background: #f4f4f5;
  color: #18181b;
}

:root.dark .mobile-menu-btn {
  color: #a1a1aa;
}

:root.dark .mobile-menu-btn:hover {
  background: #27272a;
  color: #f4f4f5;
}

/* ── Header: hide on desktop for settings page (has own nav) ── */
@media (min-width: 769px) {
  header.header--settings {
    display: none;
  }
}

/* ── Responsive: mobile ≤ 768px ── */
@media (max-width: 768px) {
  .mobile-menu-btn {
    display: flex;
  }

  .app-main {
    margin-left: 0 !important;
    padding: 12px 16px;
  }

  .app-main.sidebar-closed {
    margin-left: 0 !important;
  }

  .header-logo {
    height: 30px !important;
  }

  .logo {
    font-size: 20px !important;
  }
}
</style>

<style>
/* Global z-index fixes */
.fixed.inset-0.z-50,
.fixed.grid.w-full.max-w-lg.shadow-lg.duration-200 {
  z-index: 99999999;
}

/* Mobile: push settings content below fixed header */
@media (max-width: 768px) {
  .app--fullscreen > .settings-full-page {
    margin-top: 56px;
  }
}
</style>
