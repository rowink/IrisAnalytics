<script setup lang="ts">
import TimeRangeSelect from "@/components/TimeRangeSelect.vue";
import { useSettingsStore } from "@/stores/settings";
import { useI18n } from "vue-i18n";
import type { Locale } from "@/i18n/locales";

const settings = useSettingsStore();
const { t } = useI18n();

function switchLocale(locale: Locale) {
  settings.setLocale(locale);
}
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.general") }}</h3>
    <p class="section-desc">{{ t("settings.generalDesc") }}</p>
    <div class="setting-card">
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.language") }}</span>
          <span class="setting-desc">{{ t("settings.languageDesc") }}</span>
        </div>
        <div class="setting-control">
          <Select :model-value="settings.locale" @update:model-value="(v: string) => switchLocale(v as Locale)">
            <SelectTrigger class="w-[130px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="zh-CN">中文</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  </section>

  <section class="settings-section mt-5">
    <div class="setting-card">
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.defaultTime") }}</span>
          <span class="setting-desc">{{ t("settings.defaultTimeDesc") }}</span>
        </div>
        <div class="setting-control">
          <TimeRangeSelect :model-value="settings.defaultTime" trigger-class="w-[130px] sm:w-[180px]" :show-label="false" @update:model-value="(v: string) => (settings.defaultTime = v)" />
        </div>
      </div>
    </div>
  </section>
</template>
