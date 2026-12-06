import { formatTime, countData, echartsData } from "./index.js";
// siteID 会拼进 Analytics Engine 原始 SQL，必须转义单引号防止注入（SQLite 方言：' -> ''）
const escapeSql = (str) => String(str).replace(/'/g, "''");
// 白名单格式：`siteID | domain`，逗号或换行分隔；返回 siteID 集合，未配置时返回 null
const getWhitelistSiteIds = (env) => {
  if (!env.CLOUDFLARE_WEBSITE_WHITELIST) return null;
  return env.CLOUDFLARE_WEBSITE_WHITELIST.split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("|")[0].trim());
};
const formatCount = (value) => (Number(value) >= 1000 ? `${(Number(value) / 1000).toFixed(1)}K` : Number(value));
export const vh_INIT = async (env, time, siteID, tz, type = null) => {
  // 查询
  const defaultHeaders = { "content-type": "application/json;charset=UTF-8", "X-Source": "Cloudflare-Workers", Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` };
  const defaultUrl = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/analytics_engine/sql`;
  const SQL_BASE = `FROM AnalyticsDataset WHERE timestamp >= ${formatTime(time, tz)}`;
  const SQL_WHERE = `${SQL_BASE} AND blob1 = '${escapeSql(siteID)}'`;
  let resJSON;
  switch (type) {
    // 获取数据
    case "visit":
      {
        const query = `SELECT SUM(_sample_interval) AS views, SUM(IF(double1 = '1', double1, 0.0)) AS visitor, SUM(IF(double2 = '1', double2, 0.0)) AS visit ${SQL_WHERE}`;
        const res = await fetch(defaultUrl, { method: "POST", body: query, headers: defaultHeaders });
        const { data } = await res.json();
        const { visitor, visit, views } = data[0];
        resJSON = { visitor: visitor >= 1000 ? `${(visitor / 1000).toFixed(1)}K` : visitor, visit: visit >= 1000 ? `${(visit / 1000).toFixed(1)}K` : visit, views: Number(views) >= 1000 ? `${(Number(views) / 1000).toFixed(1)}K` : Number(views) };
      }
      break;

    // 获取 WebSite 列表
    case "list":
      {
        const query = "SELECT blob1, blob2 FROM AnalyticsDataset GROUP BY blob1, blob2";
        const res = await fetch(defaultUrl, { method: "POST", body: query, headers: defaultHeaders });
        const { data } = await res.json();
        const seen = new Set();
        const merged = (data || []).reverse().filter((row) => {
          if (seen.has(row.blob1)) return false;
          seen.add(row.blob1);
          return true;
        });
        // 校验白名单
        const whitelist = getWhitelistSiteIds(env);
        if (whitelist) {
          resJSON = merged.filter((i) => whitelist.includes(i.blob1)).map((i) => ({ id: i.blob1, host: i.blob2 }));
        } else {
          resJSON = merged.map((i) => ({ id: i.blob1, host: i.blob2 })).slice(0, 100);
        }
      }
      break;

    // 获取图表
    case "echarts":
      {
        const query = `SELECT formatDateTime(timestamp, '%Y-%m-%d %H:00:00') AS hour, SUM(_sample_interval) AS count, SUM(IF(double1 = '1', _sample_interval, 0)) AS visitors ${SQL_WHERE} GROUP BY hour ORDER BY hour`;
        const res = await fetch(defaultUrl, { method: "POST", body: query, headers: defaultHeaders });
        const { data } = await res.json();
        resJSON = echartsData(data, time, tz);
      }
      break;

    // 概览：一次聚合查询所有站点的访问量与图表数据，按 siteId 分组返回
    case "overview":
      {
        const query = `SELECT blob1 AS siteId, formatDateTime(timestamp, '%Y-%m-%d %H:00:00') AS hour, SUM(_sample_interval) AS count, SUM(IF(double1 = '1', _sample_interval, 0)) AS visitors, SUM(IF(double1 = '1', double1, 0.0)) AS visitor, SUM(IF(double2 = '1', double2, 0.0)) AS visit ${SQL_BASE} GROUP BY siteId, hour ORDER BY hour`;
        const res = await fetch(defaultUrl, { method: "POST", body: query, headers: defaultHeaders });
        const { data } = await res.json();
        const whitelist = getWhitelistSiteIds(env);
        const grouped = {};
        for (const row of data || []) {
          if (whitelist && !whitelist.includes(row.siteId)) continue;
          (grouped[row.siteId] ||= []).push(row);
        }
        resJSON = {};
        for (const [siteId, rows] of Object.entries(grouped)) {
          const totals = rows.reduce(
            (acc, row) => {
              acc.views += Number(row.count) || 0;
              acc.visitor += Number(row.visitor) || 0;
              acc.visit += Number(row.visit) || 0;
              return acc;
            },
            { views: 0, visitor: 0, visit: 0 }
          );
          resJSON[siteId] = {
            visit: { views: formatCount(totals.views), visitor: formatCount(totals.visitor), visit: formatCount(totals.visit) },
            echarts: echartsData(rows, time, tz)
          };
        }
      }
      break;

    default:
      {
        const keyARR = { path: "blob3", referrer: "blob4", os: "blob5", soft: "blob6", area: "blob7", device: "blob9", ip: "blob12", ua: "blob8" };
        const query = `SELECT ${keyARR[type]} ${SQL_WHERE}`;
        const res = await fetch(defaultUrl, { method: "POST", body: query, headers: defaultHeaders });
        const { data } = await res.json();
        // 处理其他数据
        resJSON = countData(data, keyARR[type], {}).slice(0, 100);
        // 处理Area - pass ISO code directly for i18n lookup
        if (type == "area") resJSON.forEach((i) => (i.code = i.name));
      }
      break;
  }
  return resJSON;
};
