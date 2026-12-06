<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { Copy, Check } from "@lucide/vue";
import { useClipboard, useDebounceFn } from "@vueuse/core";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const badgePeriods = [
  { label: t("time.today"), value: "today" },
  { label: t("time.yesterday"), value: "1d" },
  { label: t("time.thisWeek"), value: "week" },
  { label: t("time.thisMonth"), value: "month" },
  { label: t("time.last7days"), value: "7d" },
  { label: t("time.last30days"), value: "30d" },
  { label: t("time.last60days"), value: "60d" },
  { label: t("time.last90days"), value: "90d" }
];

// ── Interface tab (独立的 siteID + 签名，用于 Stats API / Top Pages API) ──
const apiWebsiteId = ref("");
const apiSign = ref("");
const apiPeriod = ref("today");
const topLimit = ref("10");
// 自定义 TOP N：仅接受 1-100 的整数，与服务端 /top 的钳制范围一致；非法输入时隐藏接口地址
const customTopLimit = ref("30");
const effectiveTopLimit = computed((): string | null => {
  if (topLimit.value !== "custom") return topLimit.value;
  const n = Number(customTopLimit.value);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? String(n) : null;
});
let apiReqSeq = 0;

const fetchApiSign = async () => {
  const siteID = apiWebsiteId.value.trim();
  const seq = ++apiReqSeq;
  if (!siteID) {
    apiSign.value = "";
    return;
  }
  try {
    const res = await fetch(`/sign?siteID=${encodeURIComponent(siteID)}`);
    const data = await res.json();
    if (seq !== apiReqSeq) return;
    apiSign.value = res.ok && data.success ? data.sign : "";
  } catch {
    if (seq !== apiReqSeq) return;
    apiSign.value = "";
  }
};

const debouncedFetchApiSign = useDebounceFn(fetchApiSign, 500);
watch([apiWebsiteId, apiPeriod], () => debouncedFetchApiSign(), { immediate: true });

// Stats / Top 两个 URL 的复制状态各自独立，避免点一个全部打勾
const { copy: copyStatsUrl, copied: statsUrlCopied } = useClipboard();
const { copy: copyTopUrl, copied: topUrlCopied } = useClipboard();

const apiStatsUrl = computed((): string | null => {
  const siteID = apiWebsiteId.value.trim();
  if (!siteID || !apiSign.value) return null;
  const params = new URLSearchParams({ siteID, time: apiPeriod.value, sign: apiSign.value });
  return `${location.origin}/stats?${params.toString()}`;
});

const apiTopUrl = computed((): string | null => {
  const siteID = apiWebsiteId.value.trim();
  const limit = effectiveTopLimit.value;
  if (!siteID || !apiSign.value || !limit) return null;
  const params = new URLSearchParams({ siteID, time: apiPeriod.value, limit, sign: apiSign.value });
  return `${location.origin}/top?${params.toString()}`;
});
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.interface") }}</h3>
    <p class="section-desc">{{ t("settings.interfaceDesc") }}</p>
    <div class="setting-card">
      <!-- Website ID -->
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.websiteId") }}</span>
          <span class="setting-desc">{{ t("settings.websiteIdPlaceholder") }}</span>
        </div>
        <div class="setting-control">
          <input v-model="apiWebsiteId" type="text" :placeholder="t('settings.websiteIdPlaceholder')" class="tools-input" />
        </div>
      </div>

      <!-- Period -->
      <div class="setting-row">
        <div class="setting-info">
          <span class="code-preview-label">{{ t("settings.badgePeriod") }}</span>
        </div>
        <div class="setting-control">
          <Select :model-value="apiPeriod" @update:model-value="apiPeriod = $event">
            <SelectTrigger class="w-[130px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem v-for="p in badgePeriods" :key="p.value" :value="p.value">{{ p.label }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <!-- Stats API -->
      <div class="setting-row code-preview-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.statsTitle") }}</span>
          <span class="setting-desc">{{ t("settings.statsDesc") }}</span>
        </div>
        <button v-if="apiStatsUrl" class="copy-btn" :class="{ copied: statsUrlCopied }" @click="copyStatsUrl(apiStatsUrl)" :title="statsUrlCopied ? t('settings.copied') : t('settings.statsCopyUrl')">
          <Copy v-if="!statsUrlCopied" class="w-4 h-4" />
          <Check v-else class="w-4 h-4" />
        </button>
      </div>
      <div v-if="apiStatsUrl">
        <div class="code-preview-header"></div>
        <pre class="code-block"><code>{{ apiStatsUrl }}</code></pre>
        <p class="badge-embed-hint">{{ t("settings.statsEmbedHint") }}</p>
      </div>

      <!-- Top Pages API -->
      <div class="setting-row code-preview-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.topTitle") }}</span>
          <span class="setting-desc">{{ t("settings.topDesc") }}</span>
        </div>
        <div class="setting-control flex items-center gap-2">
          <Select :model-value="topLimit" @update:model-value="topLimit = $event">
            <SelectTrigger class="w-[130px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="5">TOP 5</SelectItem>
                <SelectItem value="10">TOP 10</SelectItem>
                <SelectItem value="20">TOP 20</SelectItem>
                <SelectItem value="50">TOP 50</SelectItem>
                <SelectItem value="100">TOP 100</SelectItem>
                <SelectItem value="custom">{{ t("settings.topCustom") }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Input v-if="topLimit === 'custom'" v-model="customTopLimit" type="number" min="1" max="100" class="w-[90px]" placeholder="1-100" />
        </div>
      </div>
      <div v-if="apiTopUrl">
        <div class="code-preview-header">
          <span class="code-preview-label">{{ t("settings.topUrlLabel") }}</span>
          <button class="copy-btn" :class="{ copied: topUrlCopied }" @click="copyTopUrl(apiTopUrl)" :title="topUrlCopied ? t('settings.copied') : t('settings.copyUrl')">
            <Copy v-if="!topUrlCopied" class="w-4 h-4" />
            <Check v-else class="w-4 h-4" />
          </button>
        </div>
        <pre class="code-block"><code>{{ apiTopUrl }}</code></pre>
        <p class="badge-embed-hint">{{ t("settings.topEmbedHint") }}</p>
      </div>
    </div>
  </section>
</template>
