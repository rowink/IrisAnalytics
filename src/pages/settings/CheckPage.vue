<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { CircleCheck, CircleX } from "@lucide/vue";

const { t } = useI18n();
const router = useRouter();

// ── Check tab：校验分析脚本与访问白名单 ──
interface CheckScriptResult {
  url: string;
  expectedSrc: string;
  reachable: boolean;
  found: boolean;
  srcMatched: boolean;
  idMatched: boolean;
  ok: boolean;
  srcs: string[];
  siteIds: string[];
}

interface CheckResult {
  valid: boolean;
  configured: boolean;
  allowed: boolean;
  host: string;
  siteId: string;
  domainMatches: string[];
  siteIdMatches: string[];
  script: CheckScriptResult | null;
}

interface CheckItem {
  key: "script" | "whitelist";
  label: string;
  state: "pass" | "fail";
  detail: string;
}

const checkDomain = ref("");
const checkSiteId = ref("");
const checkLoading = ref(false);
const checkError = ref(false);
const checkResult = ref<CheckResult | null>(null);

const canCheck = computed(() => checkDomain.value.trim() !== "" && checkSiteId.value.trim() !== "");

const runCheck = async () => {
  if (!canCheck.value || checkLoading.value) return;
  checkLoading.value = true;
  checkError.value = false;
  checkResult.value = null;
  try {
    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "check",
        siteID: checkSiteId.value.trim(),
        domain: checkDomain.value.trim(),
        scriptUrl: `${location.origin}/tracker.min.js`
      })
    });
    const data = await res.json();
    if (data?.code === 401) {
      router.push({ name: "login" });
      return;
    }
    if (!res.ok || !data?.success) throw new Error("check failed");
    checkResult.value = data.data as CheckResult;
  } catch {
    checkError.value = true;
  } finally {
    checkLoading.value = false;
  }
};

const buildScriptItem = (script: CheckScriptResult | null): CheckItem => {
  const label = t("settings.checkScriptLabel");
  if (!script || !script.url) {
    return { key: "script", label, state: "fail", detail: t("settings.checkResultInvalid") };
  }
  if (!script.reachable) {
    return { key: "script", label, state: "fail", detail: t("settings.checkScriptUnreachable", { url: script.url }) };
  }
  if (!script.found) {
    return { key: "script", label, state: "fail", detail: t("settings.checkScriptMissing") };
  }
  if (!script.srcMatched) {
    return {
      key: "script",
      label,
      state: "fail",
      detail: t("settings.checkScriptSrcMismatch", {
        expected: script.expectedSrc,
        actual: script.srcs.join(", ") || "-"
      })
    };
  }
  if (!script.idMatched) {
    return {
      key: "script",
      label,
      state: "fail",
      detail: script.siteIds.length ? t("settings.checkScriptIdMismatch", { ids: script.siteIds.join(", ") }) : t("settings.checkScriptNoId")
    };
  }
  return { key: "script", label, state: "pass", detail: t("settings.checkScriptOk") };
};

const buildWhitelistItem = (r: CheckResult): CheckItem => {
  const label = t("settings.checkWhitelistLabel");
  if (!r.valid) {
    return { key: "whitelist", label, state: "fail", detail: t("settings.checkResultInvalid") };
  }
  if (r.allowed) {
    return {
      key: "whitelist",
      label,
      state: "pass",
      detail: r.configured ? t("settings.checkWhitelistOk") : t("settings.checkWhitelistPublic")
    };
  }
  const hasId = r.siteIdMatches.length > 0;
  const hasDomain = r.domainMatches.length > 0;
  if (hasId && !hasDomain) {
    return {
      key: "whitelist",
      label,
      state: "fail",
      detail: t("settings.checkIdMismatchDetail", { domains: r.siteIdMatches.join(", ") })
    };
  }
  if (hasDomain && !hasId) {
    return {
      key: "whitelist",
      label,
      state: "fail",
      detail: t("settings.checkDomainMismatchDetail", { ids: r.domainMatches.join(", ") })
    };
  }
  return {
    key: "whitelist",
    label,
    state: "fail",
    detail: hasId && hasDomain ? t("settings.checkResultPairMismatch") : t("settings.checkResultFail")
  };
};

const checkItems = computed<CheckItem[] | null>(() => {
  const r = checkResult.value;
  if (!r) return null;
  return [buildScriptItem(r.script), buildWhitelistItem(r)];
});
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.check") }}</h3>
    <p class="section-desc">{{ t("settings.checkDesc") }}</p>
    <div class="setting-card">
      <div class="check-form">
        <label class="check-field">
          <span class="check-label">{{ t("settings.checkDomain") }}</span>
          <input v-model="checkDomain" type="text" class="check-input" :placeholder="t('settings.checkDomainPlaceholder')" @keyup.enter="runCheck" />
        </label>
        <label class="check-field">
          <span class="check-label">{{ t("settings.websiteId") }}</span>
          <input v-model="checkSiteId" type="text" class="check-input" :placeholder="t('settings.websiteIdPlaceholder')" @keyup.enter="runCheck" />
        </label>
        <button class="check-submit" :disabled="!canCheck || checkLoading" @click="runCheck">
          {{ checkLoading ? t("common.loading") : t("settings.checkButton") }}
        </button>
      </div>

      <div v-if="checkError" class="check-result">
        <CircleX class="check-result-icon" />
        <div class="check-result-content">
          <p class="check-result-title">{{ t("settings.checkNetworkError") }}</p>
        </div>
      </div>
      <div v-else-if="checkItems" class="check-list">
        <div v-for="item in checkItems" :key="item.key" class="check-item" :class="`check-item--${item.state}`">
          <CircleCheck v-if="item.state === 'pass'" class="check-item-icon" />
          <CircleX v-else class="check-item-icon" />
          <div class="check-item-content">
            <p class="check-item-title">{{ item.label }}</p>
            <p v-if="item.detail" class="check-item-detail">{{ item.detail }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
