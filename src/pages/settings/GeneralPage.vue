<script setup lang="ts">
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
          <Select :model-value="settings.defaultTime" @update:model-value="(v: string) => (settings.defaultTime = v)">
            <SelectTrigger class="w-[130px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="today">{{ t("time.today") }}</SelectItem>
                <SelectItem value="1d">{{ t("time.yesterday") }}</SelectItem>
                <SelectItem value="week">{{ t("time.thisWeek") }}</SelectItem>
                <SelectItem value="month">{{ t("time.thisMonth") }}</SelectItem>
                <SelectItem value="7d">{{ t("time.last7days") }}</SelectItem>
                <SelectItem value="30d">{{ t("time.last30days") }}</SelectItem>
                <SelectItem value="60d">{{ t("time.last60days") }}</SelectItem>
                <SelectItem value="90d">{{ t("time.last90days") }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  </section>
</template>
