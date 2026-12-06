<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { Copy, Check } from "@lucide/vue";
import { useClipboard, useDebounceFn } from "@vueuse/core";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const websiteId = ref("");
const scriptTag = computed(() => {
  const host = location.host;
  const id = websiteId.value.trim();
  if (!id) return null;
  return `<script defer src="https://${host}/tracker.min.js" data-website-id="${id}"><` + `/script>`;
});
const { copy, copied } = useClipboard();

// Tools: badge embed
const badgePeriod = ref("today");
const badgeLabelUv = ref("");
const badgeLabelPv = ref("");
const previewFailed = ref(false);
const { copy: copyBadge, copied: badgeCopied } = useClipboard();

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

const buildBadgeUrl = (style: "uv" | "pv", sign: string) => {
  const siteID = websiteId.value.trim();
  const params = new URLSearchParams({ siteID, time: badgePeriod.value, style });
  const custom = style === "uv" ? badgeLabelUv.value : badgeLabelPv.value;
  const label = custom.trim() || t(badgeLabelKeys[style][badgePeriod.value]);
  params.set("label", label);
  params.set("sign", sign);
  return `${location.origin}/badge?${params.toString()}`;
};

// 周期 → i18n 默认徽标标题（用户未自定义时使用，随周期联动，按徽标类型区分访客/浏览）
const badgeLabelKeys: Record<"uv" | "pv", Record<string, string>> = {
  uv: {
    today: "badge.labelUvToday",
    "1d": "badge.labelUvYesterday",
    week: "badge.labelUvThisWeek",
    month: "badge.labelUvThisMonth",
    "7d": "badge.labelUv7d",
    "30d": "badge.labelUv30d",
    "60d": "badge.labelUv60d",
    "90d": "badge.labelUv90d"
  },
  pv: {
    today: "badge.labelPvToday",
    "1d": "badge.labelPvYesterday",
    week: "badge.labelPvThisWeek",
    month: "badge.labelPvThisMonth",
    "7d": "badge.labelPv7d",
    "30d": "badge.labelPv30d",
    "60d": "badge.labelPv60d",
    "90d": "badge.labelPv90d"
  }
};

// 签名由服务端生成（盐仅存于服务端 env），前端不接触盐
const badgeUrls = ref<string[]>([]);
const badgeSign = ref("");
let badgeReqSeq = 0;

const loadBadgeUrls = async () => {
  const siteID = websiteId.value.trim();
  const seq = ++badgeReqSeq;
  if (!siteID) {
    badgeUrls.value = [];
    badgeSign.value = "";
    previewFailed.value = false;
    return;
  }
  try {
    const res = await fetch(`/sign?siteID=${encodeURIComponent(siteID)}`);
    const data = await res.json();
    if (seq !== badgeReqSeq) return;
    if (!res.ok || !data.success) {
      badgeUrls.value = [];
      badgeSign.value = "";
      previewFailed.value = true;
      return;
    }
    badgeUrls.value = (["pv", "uv"] as const).map((style) => buildBadgeUrl(style, data.sign));
    badgeSign.value = data.sign;
    previewFailed.value = false;
  } catch {
    if (seq !== badgeReqSeq) return;
    badgeUrls.value = [];
    badgeSign.value = "";
    previewFailed.value = true;
  }
};

const badgeEmbed = computed((): string | null => {
  const urls = badgeUrls.value;
  if (!urls.length) return null;
  return `<!-- Iris Analytics Badge -->
${urls.map((url) => `<img src="${url}" alt="Iris Analytics Badge" />`).join("\n")}`;
});

// 输入防抖：websiteId/label 逐字符输入时避免频繁请求 /sign
const debouncedLoadBadgeUrls = useDebounceFn(loadBadgeUrls, 500);
watch(
  [websiteId, badgePeriod, badgeLabelUv, badgeLabelPv],
  () => {
    previewFailed.value = false;
    debouncedLoadBadgeUrls();
  },
  { immediate: true }
);
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.tools") }}</h3>
    <p class="section-desc">{{ t("settings.toolsDesc") }}</p>
    <div class="setting-card">
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.websiteId") }}</span>
          <span class="setting-desc">{{ t("settings.websiteIdPlaceholder") }}</span>
        </div>
        <div class="setting-control">
          <input v-model="websiteId" type="text" :placeholder="t('settings.websiteIdPlaceholder')" class="tools-input" />
        </div>
      </div>
      <div v-if="scriptTag">
        <div class="code-preview-header">
          <span class="code-preview-label">{{ t("settings.trackingCode") }}</span>
          <button class="copy-btn" :class="{ copied }" @click="copy(scriptTag)" :title="copied ? t('settings.copied') : t('settings.copyCode')">
            <Copy v-if="!copied" class="w-4 h-4" />
            <Check v-else class="w-4 h-4" />
          </button>
        </div>
        <pre class="code-block"><code>{{ scriptTag }}</code></pre>
      </div>

      <!-- Badge image title & subtitle -->
      <div class="setting-row code-preview-row">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.badgeImageTitle") }}</span>
          <span class="setting-desc">{{ t("settings.badgeImageDesc") }}</span>
        </div>
      </div>

      <!-- Live preview -->
      <div v-if="badgeUrls.length">
        <div class="code-preview-header">
          <span class="code-preview-label">{{ t("settings.badgePreview") }}</span>
        </div>
        <div class="badge-preview-area">
          <template v-if="!previewFailed">
            <img v-for="url in badgeUrls" :key="url" :src="url" alt="Iris Analytics Badge" class="badge-preview-img" @error="previewFailed = true" />
          </template>
          <span v-else class="badge-preview-error">{{ t("settings.badgePreviewError") }}</span>
        </div>
      </div>

      <!-- Period selector -->
      <div class="setting-row">
        <div class="setting-info">
          <span class="code-preview-label">{{ t("settings.badgePeriod") }}</span>
        </div>
        <div class="setting-control">
          <Select :model-value="badgePeriod" @update:model-value="badgePeriod = $event">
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

      <!-- Visitor badge label -->
      <div class="setting-row">
        <div class="setting-info">
          <span class="code-preview-label">{{ t("settings.badgeLabelUv") }}</span>
        </div>
        <div class="setting-control">
          <input v-model="badgeLabelUv" type="text" maxlength="50" :placeholder="t(badgeLabelKeys.uv[badgePeriod])" class="tools-input" />
        </div>
      </div>

      <!-- Views badge label -->
      <div class="setting-row">
        <div class="setting-info">
          <span class="code-preview-label">{{ t("settings.badgeLabelPv") }}</span>
        </div>
        <div class="setting-control">
          <input v-model="badgeLabelPv" type="text" maxlength="50" :placeholder="t(badgeLabelKeys.pv[badgePeriod])" class="tools-input" />
        </div>
      </div>

      <!-- Embed code -->
      <div v-if="badgeEmbed">
        <div class="code-preview-header">
          <span class="code-preview-label">{{ t("settings.badgeCode") }}</span>
          <button class="copy-btn" :class="{ copied: badgeCopied }" @click="copyBadge(badgeEmbed)" :title="badgeCopied ? t('settings.copied') : t('settings.badgeCopyCode')">
            <Copy v-if="!badgeCopied" class="w-4 h-4" />
            <Check v-else class="w-4 h-4" />
          </button>
        </div>
        <pre class="code-block badge-code-block"><code>{{ badgeEmbed }}</code></pre>
        <p class="badge-embed-hint">{{ t("settings.badgeEmbedHint") }}</p>
      </div>
    </div>
  </section>
</template>
