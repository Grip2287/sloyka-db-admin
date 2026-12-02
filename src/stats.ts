// src/stats.ts — сводки для главной: считаются в браузере по записям из dataProvider.
// Для больших таблиц берётся не больше statsLimit записей (по умолчанию 1000).
import { useDataProvider } from "ra-core";
import { useQueries } from "@tanstack/react-query";
import { useAdminConfig, type Filter } from "./config";

type Rec = Record<string, unknown>;

/** {"status!": "x", "stock<": 5, "date>=": "2026-01-01", "city": ["A","B"]} → проверка записи. */
export const matches = (rec: Rec, filter: Filter = {}) =>
  Object.entries(filter).every(([key, want]) => {
    const m = key.match(/^(.*?)(!|<=|>=|<|>)?$/)!;
    const v = rec[m[1]] as number | string;
    const w = want as number | string;
    switch (m[2]) {
      case "!":
        return Array.isArray(want) ? !want.includes(v) : v !== want;
      case "<":
        return v < w;
      case "<=":
        return v <= w;
      case ">":
        return v > w;
      case ">=":
        return v >= w;
      default:
        return Array.isArray(want) ? want.includes(v) : v === want;
    }
  });

/** Записи нескольких разделов для подсчёта. Один запрос на раздел — виджеты делят кэш. */
export const useTablesRecords = (tables: string[]) => {
  const { statsLimit = 1000 } = useAdminConfig();
  const dataProvider = useDataProvider();
  const results = useQueries({
    queries: tables.map((table) => ({
      queryKey: ["sloyka-admin:stats", table, statsLimit],
      queryFn: () =>
        dataProvider.getList(table, {
          pagination: { page: 1, perPage: statsLimit },
          sort: { field: "id", order: "DESC" },
          filter: {},
        }),
      staleTime: 30_000,
    })),
  });
  return results.map((r) => ({
    all: (r.data?.data ?? []) as Rec[],
    isPending: r.isPending,
    error: r.error ? r.error.message || "Ошибка данных" : undefined,
    /** Записей больше, чем взяли для подсчёта: числа приблизительные. */
    partial: r.data?.total != null && r.data.total > r.data.data.length,
  }));
};

export const useRecords = (table: string, filter?: Filter) => {
  const [r] = useTablesRecords([table]);
  return { ...r, records: r.all.filter((x) => matches(x, filter)) };
};

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

export const total = (records: Rec[], value?: string) => {
  const sum = value
    ? records.reduce((s, r) => s + num(r[value]), 0)
    : undefined;
  return {
    count: records.length,
    sum,
    avg: sum != null && records.length ? sum / records.length : null,
  };
};

export const groups = (records: Rec[], field: string) => {
  const map = new Map<string, number>();
  for (const r of records) {
    const k = r[field] == null ? "" : String(r[field]);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map].map(([value, count]) => ({ value, count }));
};

/** Последние `months` месяцев до текущего: [{ month: "2026-03", count, sum }]. */
export const byMonth = (
  records: Rec[],
  date: string,
  value?: string,
  months = 12,
) => {
  const now = new Date();
  const rows = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { month, count: 0, sum: 0 };
  });
  const index = new Map(rows.map((r) => [r.month, r]));
  for (const r of records) {
    const row = index.get(String(r[date] ?? "").slice(0, 7));
    if (!row) continue;
    row.count++;
    if (value) row.sum += num(r[value]);
  }
  return rows;
};

// ---------- Подписи ----------

const MONTHS = [
  "Янв",
  "Фев",
  "Мар",
  "Апр",
  "Май",
  "Июн",
  "Июл",
  "Авг",
  "Сен",
  "Окт",
  "Ноя",
  "Дек",
];

/** "2026-03" → "Мар"; если месяцы из разных лет — "Мар 26". */
export const monthLabels = (rows: { month: string }[]) => {
  const years = new Set(rows.map((r) => r.month.slice(0, 4)));
  return rows.map((r) => {
    const m = MONTHS[Number(r.month.slice(5, 7)) - 1] ?? r.month;
    return years.size > 1 ? `${m} ${r.month.slice(2, 4)}` : m;
  });
};

export const formatNumber = (n: number | null | undefined, unit = "") =>
  n == null ? "—" : `${Math.round(n).toLocaleString("ru-RU")}${unit}`;
