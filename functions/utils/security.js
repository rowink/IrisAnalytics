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

/**
 * 规范化用户输入的域名 / 网址，提取 host（含端口）。
 * 支持完整 URL（如 https://example.com/path）或不带协议的裸域名（如 example.com）。
 * @param {string|null|undefined} input 用户输入
 * @returns {string} 规范化后的 host；无法解析时返回空字符串
 */
export function normalizeHost(input) {
  if (typeof input !== "string") return "";
  let value = input.trim();
  if (!value) return "";
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`;
  try {
    return new URL(value).host;
  } catch {
    return "";
  }
}

/**
 * 校验给定「网站标识 + 域名」是否通过统计白名单。
 * 未配置白名单时视为全站开放；匹配逻辑与 send.js 保持一致（标识与 host 需完全相等）。
 * @param {Record<string, string>|null|undefined} env Cloudflare Pages 环境变量
 * @param {string|null|undefined} siteId 用户输入的网站标识
 * @param {string|null|undefined} domainInput 用户输入的域名或网址
 * @returns {{ valid: boolean, configured: boolean, allowed: boolean, host: string, siteId: string, domainMatches: string[], siteIdMatches: string[] }}
 */
export function verifyWebsiteAccess(env, siteId, domainInput) {
  const host = normalizeHost(domainInput);
  const id = (siteId || "").trim();
  if (!host || !id) {
    return { valid: false, configured: false, allowed: false, host, siteId: id, domainMatches: [], siteIdMatches: [] };
  }

  const whitelist = parseWhitelist(env?.CLOUDFLARE_WEBSITE_WHITELIST);
  if (whitelist.length === 0) {
    return { valid: true, configured: false, allowed: true, host, siteId: id, domainMatches: [], siteIdMatches: [] };
  }

  const allowed = whitelist.some((entry) => entry.siteId === id && entry.domain === host);
  return {
    valid: true,
    configured: true,
    allowed,
    host,
    siteId: id,
    domainMatches: whitelist.filter((entry) => entry.domain === host).map((entry) => entry.siteId),
    siteIdMatches: whitelist.filter((entry) => entry.siteId === id).map((entry) => entry.domain)
  };
}
