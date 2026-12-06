// 统计周期：全局唯一来源，供时间筛选组件与默认周期校验复用
export const TIME_RANGE_VALUES = ["today", "1d", "2d", "3d", "week", "month", "7d", "15d", "30d", "60d", "90d"] as const;

export type TimeRangeValue = (typeof TIME_RANGE_VALUES)[number];

export interface TimeRangeOption {
  value: TimeRangeValue;
  labelKey: string;
}

export const TIME_RANGE_OPTIONS: TimeRangeOption[] = [
  { value: "today", labelKey: "time.today" },
  { value: "1d", labelKey: "time.yesterday" },
  { value: "2d", labelKey: "time.dayBeforeYesterday" },
  { value: "3d", labelKey: "time.last3days" },
  { value: "week", labelKey: "time.thisWeek" },
  { value: "month", labelKey: "time.thisMonth" },
  { value: "7d", labelKey: "time.last7days" },
  { value: "15d", labelKey: "time.last15days" },
  { value: "30d", labelKey: "time.last30days" },
  { value: "60d", labelKey: "time.last60days" },
  { value: "90d", labelKey: "time.last90days" }
];
