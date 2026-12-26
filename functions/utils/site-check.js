// 抓取目标网站首页并检查分析脚本（tracker.min.js + data-website-id）是否已正确嵌入。
// 纯 JS、零依赖、Cloudflare Workers 兼容；只读取 HTML 前 512KB，避免超大页面占用内存。

const TRACKER_PATH = /\/tracker\.min\.js(?:[?#].*)?$/i;
const MAX_HTML_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 10000;
const MAX_META_REFRESH_HOPS = 3;
const DYNAMIC_SCRIPT_CREATE_PATTERN = /createElement\s*\(\s*["']script["']\s*\)/i;
const QUOTED_STRING_PATTERN = /(["'`])([^"'`\r\n]+)\1/g;
const WEBSITE_ID_PATTERNS = [
  /dataset\.websiteId\s*=\s*["'`]([^"'`]+)["'`]/i,
  /dataset\s*\[\s*["'`]websiteId["'`]\s*\]\s*=\s*["'`]([^"'`]+)["'`]/i,
  /setAttribute\s*\(\s*["'`]data-website-id["'`]\s*,\s*["'`]([^"'`]+)["'`]\s*\)/i,
  /["'`]data-website-id["'`]\s*:\s*["'`]([^"'`]+)["'`]/i
];

/**
 * 检查目标网站是否已嵌入正确的分析脚本。
 * 依次尝试 https 与 http，抓取首页 HTML 后解析 script 标签，比对脚本地址与网站标识。
 * @param {string} host 已规范化的域名（可含端口）
 * @param {string} siteId 用户输入的网站标识
 * @param {string} expectedSrc 集成工具生成的分析脚本地址
 * @returns {Promise<{ url: string, expectedSrc: string, reachable: boolean, found: boolean, srcMatched: boolean, idMatched: boolean, ok: boolean, srcs: string[], siteIds: string[] }>}
 */
export async function checkWebsiteScript(host, siteId, expectedSrc) {
  const expected = normalizeScriptUrl(expectedSrc);
  const result = {
    url: "",
    expectedSrc: expected,
    reachable: false,
    found: false,
    srcMatched: false,
    idMatched: false,
    ok: false,
    srcs: [],
    siteIds: []
  };
  if (!host) return result;

  const pages = await fetchSitePages(host);
  if (pages.length === 0) return result;
  result.url = pages[0].url;
  result.reachable = true;

  const allScripts = pages.flatMap(({ url, html }) => {
    const origin = new URL(url).origin;
    return [...extractScriptTags(html, origin), ...extractDynamicScriptTags(html, origin)];
  });
  const trackerScripts = allScripts.filter((script) => script.src && TRACKER_PATH.test(script.src));

  result.srcs = unique(trackerScripts.map((script) => script.src));
  result.siteIds = unique(trackerScripts.map((script) => script.siteId).filter(Boolean));
  result.found = trackerScripts.length > 0;
  result.srcMatched = trackerScripts.some((script) => matchesExpectedScript(script.src, expected));
  result.idMatched = trackerScripts.some((script) => script.siteId === siteId);
  result.ok = trackerScripts.some((script) => matchesExpectedScript(script.src, expected) && script.siteId === siteId);
  return result;
}

// 本地开发时按当前页面地址生成的期望脚本地址（如 http://127.0.0.1:8788/tracker.min.js）
// 不可能与线上站点嵌入的脚本域名一致，因此仅比较脚本路径。
function matchesExpectedScript(actualSrc, expected) {
  const actual = normalizeScriptUrl(actualSrc);
  if (!actual || !expected) return false;
  if (actual === expected) return true;
  try {
    const actualUrl = new URL(actual);
    const expectedUrl = new URL(expected);
    return isLoopbackHost(expectedUrl.hostname) && actualUrl.pathname === expectedUrl.pathname;
  } catch {
    return false;
  }
}

function isLoopbackHost(hostname) {
  return hostname === "localhost" || hostname === "::1" || hostname === "[::1]" || /^127(?:\.\d{1,3}){3}$/.test(hostname);
}

// 依次尝试 https 与 http 抓取首页，并跟随页面内的 meta refresh 跳转（如多语言站点从 / 跳转到 /zh/）。
async function fetchSitePages(host) {
  for (const scheme of ["https", "http"]) {
    const firstUrl = `${scheme}://${host}/`;
    const html = await fetchPage(firstUrl);
    if (html === null) continue;
    const pages = [{ url: firstUrl, html }];
    let currentUrl = firstUrl;
    let currentHtml = html;
    for (let hop = 0; hop < MAX_META_REFRESH_HOPS; hop++) {
      const nextUrl = extractMetaRefresh(currentUrl, currentHtml);
      if (!nextUrl || pages.some((page) => page.url === nextUrl)) break;
      const nextHtml = await fetchPage(nextUrl);
      if (nextHtml === null) break;
      pages.push({ url: nextUrl, html: nextHtml });
      currentUrl = nextUrl;
      currentHtml = nextHtml;
    }
    return pages;
  }
  return [];
}

function extractMetaRefresh(pageUrl, html) {
  const metaPattern = /<meta\b[^>]*>/gi;
  let match;
  while ((match = metaPattern.exec(html)) !== null) {
    const tag = match[0];
    if (readAttribute(tag, "http-equiv").toLowerCase() !== "refresh") continue;
    const target = parseRefreshTarget(readAttribute(tag, "content"));
    if (!target) continue;
    try {
      const next = new URL(target, pageUrl);
      if (next.protocol === "https:" || next.protocol === "http:") return next.href;
    } catch {
      // 忽略无法解析的跳转目标
    }
  }
  return "";
}

function parseRefreshTarget(content) {
  const match = content.match(/url\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;]+))/i);
  if (!match) return "";
  return (match[1] ?? match[2] ?? match[3] ?? "").trim();
}

async function fetchPage(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
      }
    });
    if (!response.ok) return null;
    const text = await response.text();
    return text.slice(0, MAX_HTML_BYTES);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractScriptTags(html, pageOrigin) {
  const scripts = [];
  const tagPattern = /<script\b[^>]*>/gi;
  let match;
  while ((match = tagPattern.exec(html)) !== null) {
    const tag = match[0];
    const src = readAttribute(tag, "src");
    const siteId = readAttribute(tag, "data-website-id");
    if (!src && !siteId) continue;
    scripts.push({ src: src ? resolveUrl(src, pageOrigin) : "", siteId });
  }
  return scripts;
}

function readAttribute(tag, name) {
  const pattern = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(pattern);
  if (!match) return "";
  return (match[1] ?? match[2] ?? match[3] ?? "").trim();
}

// 解析通过内联脚本动态插入分析脚本的写法（如 PaintX：createElement('script') + dataset.websiteId）。
// 仅检查确实调用了 createElement("script") 的内联脚本，并在同一脚本块内匹配脚本地址与网站标识。
function extractDynamicScriptTags(html, pageOrigin) {
  const scripts = [];
  const blockPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let block;
  while ((block = blockPattern.exec(html)) !== null) {
    if (readAttribute(`<script ${block[1]}>`, "src")) continue;
    const code = block[2];
    if (!DYNAMIC_SCRIPT_CREATE_PATTERN.test(code)) continue;
    const websiteIds = collectWebsiteIds(code);
    if (websiteIds.length === 0) continue;
    for (const source of collectScriptUrls(code, pageOrigin)) {
      scripts.push({ src: source.src, siteId: findNearestWebsiteId(websiteIds, source.index) });
    }
  }
  return scripts;
}

function collectWebsiteIds(code) {
  const ids = [];
  for (const pattern of WEBSITE_ID_PATTERNS) {
    const globalPattern = new RegExp(pattern.source, "gi");
    let match;
    while ((match = globalPattern.exec(code)) !== null) {
      ids.push({ siteId: match[1], index: match.index });
    }
    if (ids.length > 0) break;
  }
  return ids;
}

function collectScriptUrls(code, pageOrigin) {
  const urls = [];
  const pattern = new RegExp(QUOTED_STRING_PATTERN.source, "g");
  let match;
  while ((match = pattern.exec(code)) !== null) {
    const raw = match[2];
    if (!raw.includes("tracker.min.js")) continue;
    const resolved = resolveUrl(raw, pageOrigin);
    if (TRACKER_PATH.test(resolved)) urls.push({ src: resolved, index: match.index });
  }
  return urls;
}

function findNearestWebsiteId(websiteIds, index) {
  let nearest = websiteIds[0];
  for (const candidate of websiteIds) {
    if (Math.abs(candidate.index - index) < Math.abs(nearest.index - index)) nearest = candidate;
  }
  return nearest.siteId;
}

function resolveUrl(value, base) {
  try {
    return new URL(value, base).href;
  } catch {
    return value;
  }
}

function normalizeScriptUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return "";
  }
}

function unique(values) {
  return [...new Set(values)];
}
