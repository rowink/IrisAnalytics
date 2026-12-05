// 安全配置读取（纯 JS、零依赖、Cloudflare Workers 兼容）
// 数据来源：CLOUDFLARE_WEBSITE_WHITELIST（`WebsiteID | domain`，逗号/换行分隔）与 CLOUDFLARE_IP_BLACKLIST（IP/CIDR/通配符，逗号/换行分隔）

/**
 * 解析统计白名单配置。
 * 每条格式为 `WebsiteID | domain`，缺失站点 ID 或域名的条目会被跳过。
 * @param {string|null|undefined} raw CLOUDFLARE_WEBSITE_WHITELIST 配置原文
 * @returns {{ siteId: string, domain: string }[]}
 */
export function parseWhitelist(raw) {
  if (!raw) return [];
  const entries = [];
  for (const part of raw.split(/[\n,]+/)) {
    const line = part.trim();
    if (!line) continue;
    const [siteId, domain] = line.split("|").map((s) => s.trim());
    if (!siteId || !domain) continue;
    entries.push({ siteId, domain });
  }
  return entries;
}

/**
 * 解析 IP 黑名单配置。
 * 规则为精确 IP、CIDR 网段或通配符（如 1.2.3.*、*），此处仅做拆分，具体匹配交由 isIpBlacklisted 处理。
 * @param {string|null|undefined} raw CLOUDFLARE_IP_BLACKLIST 配置原文
 * @returns {string[]}
 */
export function parseBlacklist(raw) {
  if (!raw) return [];
  return raw
    .split(/[\n,]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * 汇总当前环境的安全配置，供前端只读展示。
 * @param {Record<string, string>|null|undefined} env Cloudflare Pages 环境变量
 * @returns {{ whitelist: { siteId: string, domain: string }[], blacklist: string[] }}
 */
export function getSecurityConfig(env) {
  return {
    whitelist: parseWhitelist(env?.CLOUDFLARE_WEBSITE_WHITELIST),
    blacklist: parseBlacklist(env?.CLOUDFLARE_IP_BLACKLIST)
  };
}
