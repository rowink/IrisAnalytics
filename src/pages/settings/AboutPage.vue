<script setup lang="ts">
import { ExternalLink } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { version } from "../../../package.json";

const { t } = useI18n();
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.about") }}</h3>
    <p class="section-desc">{{ t("settings.aboutDesc") }}</p>
    <div class="setting-card about-card">
      <div class="about-info">
        <div class="about-logo">
          <img src="/image/moe.png" alt="Iris Analytics" />
          <span>Iris Analytics</span>
        </div>
        <p class="about-version">v{{ version }}</p>
        <p class="about-desc">{{ t("settings.aboutTagline") }}</p>
        <div class="about-links">
          <a href="https://github.com/rowink/IrisAnalytics" target="_blank" rel="noopener noreferrer" class="about-link">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" /></svg>
            <span>{{ t("settings.github") }}</span>
          </a>
          <a href="https://github.com/rowink/IrisAnalytics/issues" target="_blank" rel="noopener noreferrer" class="about-link">
            <ExternalLink class="w-4 h-4" />
            <span>{{ t("settings.feedback") }}</span>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>
