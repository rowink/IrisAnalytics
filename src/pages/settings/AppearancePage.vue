<script setup lang="ts">
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useThemeStore } from "@/stores/theme";
import { useI18n } from "vue-i18n";

const theme = useThemeStore();
const { t } = useI18n();
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.theme") }}</h3>
    <p class="section-desc">{{ t("settings.themeDesc") }}</p>
    <div class="setting-card">
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.theme") }}</span>
          <span class="setting-desc">{{ t("settings.themeDesc") }}</span>
        </div>
        <div class="setting-control">
          <Select :model-value="theme.isDark ? 'dark' : 'light'" @update:model-value="theme.isDark = $event === 'dark'">
            <SelectTrigger class="w-[130px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="light">{{ t("settings.light") }}</SelectItem>
                <SelectItem value="dark">{{ t("settings.dark") }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  </section>
</template>
