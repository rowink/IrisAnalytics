// 抓取目标网站首页并检查分析脚本（tracker.min.js + data-website-id）是否已正确嵌入。
// 纯 JS、零依赖、Cloudflare Workers 兼容；只读取 HTML 前 512KB，避免超大页面占用内存。

const TRACKER_PATH = /\/tracker\.min\.js(?:[?#].*)?$/i;
const MAX_HTML_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 10000;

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

  let url = `https://${host}/`;
  let html = await fetchPage(url);
  if (html === null) {
    url = `http://${host}/`;
    html = await fetchPage(url);
  }
  result.url = url;
  if (html === null) return result;
  result.reachable = true;

  const origin = new URL(url).origin;
  const trackerScripts = extractScriptTags(html, origin).filter((script) => script.src && TRACKER_PATH.test(script.src));

  result.srcs = unique(trackerScripts.map((script) => script.src));
  result.siteIds = unique(trackerScripts.map((script) => script.siteId).filter(Boolean));
  result.found = trackerScripts.length > 0;
  result.srcMatched = trackerScripts.some((script) => expected !== "" && normalizeScriptUrl(script.src) === expected);
  result.idMatched = trackerScripts.some((script) => script.siteId === siteId);
  result.ok = trackerScripts.some((script) => expected !== "" && normalizeScriptUrl(script.src) === expected && script.siteId === siteId);
  return result;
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
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(pattern);
  if (!match) return "";
  return (match[1] ?? match[2] ?? match[3] ?? "").trim();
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
