<script setup lang="ts">
import { computed, inject } from "vue";
import type { Ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { Settings, Palette, Info, Code, ChevronLeft, X, ShieldCheck, ScanSearch } from "@lucide/vue";
import { useMediaQuery } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import "@/styles/settings.css";

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const isMobile = useMediaQuery("(max-width: 768px)");
const mobileMenuOpen = inject<Ref<boolean>>("mobileMenuOpen")!;

const tabs = computed(() => [
  { key: "general", name: "settings-general", label: t("settings.general"), icon: Settings },
  { key: "tools", name: "settings-tools", label: t("settings.tools"), icon: Code },
  { key: "check", name: "settings-check", label: t("settings.check"), icon: ScanSearch },
  { key: "interface", name: "settings-interface", label: t("settings.interface"), icon: Code },
  { key: "appearance", name: "settings-appearance", label: t("settings.theme"), icon: Palette },
  { key: "security", name: "settings-security", label: t("settings.security"), icon: ShieldCheck },
  { key: "about", name: "settings-about", label: t("settings.about"), icon: Info }
]);

const activeTab = computed(() => tabs.value.find((tab) => tab.name === route.name)?.key ?? "general");

const selectTab = (key: string) => {
  const tab = tabs.value.find((item) => item.key === key);
  if (!tab) return;
  if (route.name !== tab.name) {
    router.push({ name: tab.name });
  }
  if (isMobile.value) mobileMenuOpen.value = false;
};

const goBack = () => router.push({ name: "overview" });
</script>

<template>
  <div class="settings-full-page">
    <div class="settings-view">
      <!-- Left nav (desktop) -->
      <nav class="settings-nav">
        <div class="nav-header">
          <button class="back-btn" @click="goBack" :title="t('header.backToOverview')">
            <ChevronLeft class="w-4 h-4" />
          </button>
          <span>{{ t("header.settings") }}</span>
        </div>
        <button v-for="tab in tabs" :key="tab.key" class="nav-item" :class="{ active: activeTab === tab.key }" @click="selectTab(tab.key)">
          <component :is="tab.icon" class="nav-icon" />
          <span>{{ tab.label }}</span>
        </button>
      </nav>

      <!-- Mobile drawer -->
      <Teleport to="body">
        <Transition name="drawer">
          <div v-if="isMobile && mobileMenuOpen" class="drawer-overlay" @click.self="mobileMenuOpen = false">
            <aside class="mobile-nav">
              <div class="mobile-nav-header">
                <span>{{ t("header.settings") }}</span>
                <button class="close-btn" @click="mobileMenuOpen = false">
                  <X class="w-4 h-4" />
                </button>
              </div>
              <button v-for="tab in tabs" :key="tab.key" class="nav-item" :class="{ active: activeTab === tab.key }" @click="selectTab(tab.key)">
                <component :is="tab.icon" class="nav-icon" />
                <span>{{ tab.label }}</span>
              </button>
            </aside>
          </div>
        </Transition>
      </Teleport>

      <!-- Right content -->
      <div class="settings-content">
        <router-view v-slot="{ Component }">
          <keep-alive>
            <component :is="Component" />
          </keep-alive>
        </router-view>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-full-page {
  margin-left: 0 !important;
  width: 100%;
  max-width: none;
  box-sizing: border-box;
  min-height: calc(100vh - 56px);
}

.settings-view {
  display: flex;
  gap: 0;
  height: 100%;
  min-height: calc(100vh - 56px - 32px);
  background: #fff;
  border: 1px solid #e4e4e7;
  overflow: hidden;
}

:root.dark .settings-view {
  background: #09090b;
  border-color: #27272a;
}

/* ── Left nav ── */
.settings-nav {
  width: 220px;
  flex-shrink: 0;
  border-right: 1px solid #e4e4e7;
  padding: 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

:root.dark .settings-nav {
  border-right-color: #27272a;
}

.nav-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: #a1a1aa;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 0 12px 12px 0;
}

.back-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  color: #52525b;
  transition: all 0.15s;
  flex-shrink: 0;
}

.back-btn:hover {
  background: #f4f4f5;
  color: #18181b;
}

:root.dark .back-btn {
  color: #a1a1aa;
}

:root.dark .back-btn:hover {
  background: #27272a;
  color: #f4f4f5;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #52525b;
  text-align: left;
  width: 100%;
  transition: all 0.15s;
}

.nav-item:hover {
  background: #f4f4f5;
  color: #18181b;
}

.nav-item.active {
  background: #eaeffe;
  color: #4f6ef7;
  font-weight: 500;
}

:root.dark .nav-item {
  color: #a1a1aa;
}

:root.dark .nav-item:hover {
  background: #27272a;
  color: #f4f4f5;
}

:root.dark .nav-item.active {
  background: rgba(79, 110, 247, 0.15);
  color: #8b9cf7;
}

.nav-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

/* ── Right content ── */
.settings-content {
  flex: 1;
  padding: 24px 32px;
  overflow-y: auto;
}

/* ── Mobile drawer ── */
.drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999999;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
}

.mobile-nav {
  width: 260px;
  height: 100%;
  background: #fff;
  border-right: 1px solid #e4e4e7;
  display: flex;
  flex-direction: column;
  padding: 8px;
  gap: 2px;
}

:root.dark .mobile-nav {
  background: #09090b;
  border-right-color: #27272a;
}

.mobile-nav-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px 16px;
  font-size: 14px;
  font-weight: 600;
  color: #18181b;
}

:root.dark .mobile-nav-header {
  color: #f4f4f5;
}

.close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  color: #52525b;
  transition: background 0.15s;
}

.close-btn:hover {
  background: #f4f4f5;
}

:root.dark .close-btn {
  color: #a1a1aa;
}

:root.dark .close-btn:hover {
  background: #27272a;
}

/* ── Mobile header ── */
.mobile-settings-header {
  display: none;
}

/* ── Drawer transition ── */
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-active .mobile-nav,
.drawer-leave-active .mobile-nav {
  transition: transform 0.2s ease;
}

.drawer-enter-from .mobile-nav,
.drawer-leave-to .mobile-nav {
  transform: translateX(-100%);
}

/* ── Responsive ── */
@media (max-width: 768px) {
  .settings-view {
    flex-direction: column;
    border-radius: 0;
    border: none;
    min-height: calc(100vh - 56px);
  }

  .settings-nav {
    display: none;
  }

  .settings-content {
    padding: 16px;
  }
}
</style>
