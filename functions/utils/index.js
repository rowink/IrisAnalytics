import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
dayjs.extend(utc);
dayjs.extend(timezone);

// SqlTIme格式化
export const formatTime = (timeStr, tz) => {
  const defaultTz = new Intl.DateTimeFormat([], { timeZone: undefined }).resolvedOptions().timeZone || "UTC";
  const now = dayjs().tz(tz);
  let startDay, endDay;
  if (timeStr === "week") {
    const dayOfWeek = now.day();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    startDay = now.subtract(diffToMonday, "day").startOf("day").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
    endDay = now.add(1, "day").startOf("day").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
  } else if (timeStr === "month") {
    startDay = now.startOf("month").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
    endDay = now.add(1, "day").startOf("day").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
  } else if (timeStr === "2d") {
    // 前天：仅覆盖一整天（now-2 00:00 ~ now-1 00:00）
    startDay = now.subtract(2, "day").startOf("day").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
    endDay = now.subtract(1, "day").startOf("day").tz(defaultTz).format("YYYY-MM-DD HH:mm:ss");
  } else {
    startDay = now
      .subtract(Number(timeStr.replace("d", "")), "day")
      .startOf("day")
      .tz(defaultTz)
      .format("YYYY-MM-DD HH:mm:ss");
    endDay = now
      .add(timeStr == "1d" ? 0 : 1, "day")
      .startOf("day")
      .tz(defaultTz)
      .format("YYYY-MM-DD HH:mm:ss");
  }
  let sqlTime = "";
  switch (timeStr) {
    case "1d":
    case "2d":
    case "3d":
    case "7d":
    case "15d":
    case "30d":
    case "60d":
    case "90d":
    case "week":
    case "month":
      sqlTime = `toDateTime('${startDay}') AND timestamp < toDateTime('${endDay}')`;
      break;
    default:
      sqlTime = `NOW() - INTERVAL '${now.hour()}' HOUR`;
  }
  return sqlTime;
};

// 次数统计
export const countData = (arr, key, keyType, status = true) => {
  // 处理JS中对象无序排列问题
  const _StringKey = status ? "" : `-_-www.vvhan.com-_-`;
  let res = arr.reduce((_arr, v) => {
    _arr[`${v[key]}${_StringKey}`] ? (_arr[`${v[key]}${_StringKey}`] += Number(v["count"]) || 1) : (_arr[`${v[key]}${_StringKey}`] = Number(v["count"]) || 1);
    return _arr;
  }, {});

  // 数据处理
  const timeArr = {};
  switch (keyType.key) {
    case "today":
      Array.from({ length: keyType.now.hour() }).forEach((i, idx) => {
        timeArr[`${String(idx).padStart(2, "0")}${_StringKey}`] = 0;
      });
      break;

    case "1d":
    case "2d":
      Array.from({ length: 24 }).forEach((i, idx) => {
        timeArr[`${String(idx).padStart(2, "0")}${_StringKey}`] = 0;
      });
      break;

    case "week":
      {
        const dayOfWeek = keyType.now.day();
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        Array.from({ length: diffToMonday + 1 }).forEach((i, idx) => {
          timeArr[`${keyType.now.subtract(diffToMonday - idx, "day").format("MM.DD")}${_StringKey}`] = 0;
        });
      }
      break;

    case "month":
      Array.from({ length: keyType.now.date() }).forEach((i, idx) => {
        timeArr[`${keyType.now.startOf("month").add(idx, "day").format("MM.DD")}${_StringKey}`] = 0;
      });
      break;

    case "3d":
    case "7d":
    case "15d":
    case "30d":
    case "60d":
    case "90d":
      Array.from({ length: Number(String(keyType.key).replace("d", "")) }).forEach((i, idx) => {
        timeArr[
          `${keyType.now
            .subtract(Number(String(keyType.key).replace("d", "")), "day")
            .add(idx, "day")
            .format("MM.DD")}${_StringKey}`
        ] = 0;
      });
      break;

    default:
      break;
  }
  res = { ...timeArr, ...res };
  const totalCount = Object.values(res).reduce((acc, cur) => acc + cur, 0);
  return Object.entries(res)
    .map(([name, value]) => ({ name: name.replace(_StringKey, ""), value, per: `${Math.ceil((value / totalCount) * 100)}%` }))
    .sort((a, b) => status && b.value - a.value)
    .map((i) => ({ ...i, value: key == "t_str" ? i.value : i.value >= 1000 ? `${(i.value / 1000).toFixed(1)}K` : i.value }));
};

// Echarts
export const echartsData = (data, key, tz) => {
  // key=0 Today - 12小时
  // key=1 Last24小时 - 24小时
  // key=7 过去7天
  // key=30 过去30天
  // key=60 过去60天
  // key=90 过去90天
  const formatHour = (i) =>
    dayjs
      .utc(i.hour)
      .tz(tz)
      .format(key === "today" || key === "1d" || key === "2d" ? "HH" : "MM.DD");
  const viewsArr = data.map((i) => ({ t_str: formatHour(i), count: Number(i.count) || 0 }));
  const visitorsArr = data.map((i) => ({ t_str: formatHour(i), count: Number(i.visitors) || 0 }));
  const now = dayjs().tz(tz);
  return {
    views: countData(viewsArr, "t_str", { key, now }, false),
    visitors: countData(visitorsArr, "t_str", { key, now }, false)
  };
};
