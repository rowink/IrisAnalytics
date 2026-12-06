<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const router = useRouter();

// ── Security tab：只读展示白名单域名与黑名单 IP ──
interface WhitelistEntry {
  siteId: string;
  domain: string;
}

interface SecurityConfig {
  whitelist: WhitelistEntry[];
  blacklist: string[];
}

const security = ref<SecurityConfig | null>(null);
const securityLoading = ref(false);
const securityError = ref(false);

const fetchSecurity = async () => {
  if (security.value !== null || securityLoading.value) return;
  securityLoading.value = true;
  securityError.value = false;
  try {
    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "security" })
    });
    const data = await res.json();
    if (data?.code === 401) {
      router.push({ name: "login" });
      return;
    }
    if (!res.ok || !data?.success) throw new Error("security fetch failed");
    security.value = {
      whitelist: Array.isArray(data.data?.whitelist) ? data.data.whitelist : [],
      blacklist: Array.isArray(data.data?.blacklist) ? data.data.blacklist : []
    };
  } catch {
    securityError.value = true;
  } finally {
    securityLoading.value = false;
  }
};

onMounted(fetchSecurity);
</script>

<template>
  <section class="settings-section">
    <h3 class="section-title">{{ t("settings.security") }}</h3>
    <p class="section-desc">{{ t("settings.securityDesc") }}</p>

    <!-- Whitelist domains -->
    <div class="setting-card">
      <div class="security-card-header">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.whitelistDomains") }}</span>
          <span class="setting-desc">{{ t("settings.whitelistDomainsDesc") }}</span>
        </div>
        <div class="security-card-meta">
          <code class="security-env">CLOUDFLARE_WEBSITE_WHITELIST</code>
        </div>
      </div>
      <div v-if="securityLoading" class="security-state">{{ t("common.loading") }}</div>
      <div v-else-if="securityError" class="security-state security-error">{{ t("settings.securityLoadError") }}</div>
      <div v-else-if="!security || security.whitelist.length === 0" class="security-state">{{ t("settings.securityEmpty") }}</div>
      <ul v-else class="security-list security-list--scroll">
        <li v-for="entry in security?.whitelist ?? []" :key="entry.siteId + '|' + entry.domain" class="security-item">
          <span class="security-primary">{{ entry.domain }}</span>
          <span class="security-secondary">{{ entry.siteId }}</span>
        </li>
      </ul>
      <div v-if="security && !securityLoading && !securityError" class="security-footer">
        {{ t("settings.whitelistCount", { count: security?.whitelist.length ?? 0 }) }}
      </div>
    </div>

    <!-- Blacklist IPs -->
    <div class="setting-card mt-5">
      <div class="security-card-header">
        <div class="setting-info">
          <span class="setting-label">{{ t("settings.blacklistIps") }}</span>
          <span class="setting-desc">{{ t("settings.blacklistIpsDesc") }}</span>
        </div>
        <div class="security-card-meta">
          <code class="security-env">CLOUDFLARE_IP_BLACKLIST</code>
        </div>
      </div>
      <div v-if="securityLoading" class="security-state">{{ t("common.loading") }}</div>
      <div v-else-if="securityError" class="security-state security-error">{{ t("settings.securityLoadError") }}</div>
      <div v-else-if="!security || security.blacklist.length === 0" class="security-state">{{ t("settings.securityEmpty") }}</div>
      <ul v-else class="security-list security-list--scroll">
        <li v-for="(rule, index) in security?.blacklist ?? []" :key="index" class="security-item">
          <span class="security-primary">{{ rule }}</span>
        </li>
      </ul>
      <div v-if="security && !securityLoading && !securityError" class="security-footer">
        {{ t("settings.blacklistCount", { count: security?.blacklist.length ?? 0 }) }}
      </div>
    </div>
  </section>
</template>
