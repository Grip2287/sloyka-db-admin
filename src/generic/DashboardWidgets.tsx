// src/generic/DashboardWidgets.tsx — виджеты главной страницы (config.dashboard).
// Числа считаются в браузере по записям из dataProvider (см. src/stats.ts).
import { useGetList, useRedirect, type Identifier } from "ra-core";
import {
  Banner,
  BarChart,
  Card,
  DonutChart,
  Skeleton,
  Stats,
  Table,
  Text,
} from "sloyka";
import type { ChartTone, DashboardWidget } from "../config";
import { useLabels, useResourceSchema, type FieldMeta } from "../schema";
import {
  byMonth,
  formatNumber,
  groups,
  matches,
  monthLabels,
  total,
  useRecords,
  useTablesRecords,
} from "../stats";
import { FieldValue, isNumeric } from "./fields";
import { listFields } from "./GenericList";

type W<T extends DashboardWidget["type"]> = Extract<
  DashboardWidget,
  { type: T }
>;

const WidgetError = ({ title, error }: { title: string; error: string }) => (
  <Card>
    <Card.Head title={title} icon="alert" />
    <Text tone="crit">{error}</Text>
  </Card>
);

const partialNote = (partial: boolean) =>
  partial ? " · по последним записям" : "";

// ---------- Плитки с числами (все total-виджеты — одной строкой Stats) ----------

export const TotalsRow = ({ widgets }: { widgets: W<"total">[] }) => {
  const tables = [...new Set(widgets.map((w) => w.table))];
  const results = useTablesRecords(tables);
  if (results.some((r) => r.isPending))
    return <Skeleton variant="text" lines={2} />;
  const failed = results.find((r) => r.error);
  if (failed) return <WidgetError title="Показатели" error={failed.error!} />;
  return (
    <Stats
      items={widgets.map((w) => {
        const r = results[tables.indexOf(w.table)];
        const t = total(
          r.all.filter((x) => matches(x, w.filter)),
          w.value,
        );
        const show = w.show ?? (w.value ? "sum" : "count");
        const n = show === "count" ? t.count : show === "avg" ? t.avg : t.sum;
        return { label: w.title, value: formatNumber(n, w.unit) };
      })}
    />
  );
};

// ---------- Столбики по месяцам ----------

export const ByMonthChart = ({ w }: { w: W<"by-month"> }) => {
  const { records, isPending, error, partial } = useRecords(w.table, w.filter);
  const { fieldLabel } = useLabels();
  if (isPending) return <Skeleton variant="card" />;
  if (error) return <WidgetError title={w.title} error={error} />;
  const months = w.months ?? 12;
  const rows = byMonth(records, w.date, w.value, months);
  return (
    <BarChart
      title={w.title}
      note={(w.note ?? `За ${months} мес.`) + partialNote(partial)}
      labels={monthLabels(rows)}
      values={rows.map((r) => (w.value ? r.sum : r.count))}
      name={w.value ? fieldLabel(w.table, w.value) : "Записей"}
      unit={w.unit ?? ""}
    />
  );
};

// ---------- Кольцевая диаграмма по значениям поля ----------

export const BreakdownChart = ({ w }: { w: W<"breakdown"> }) => {
  const { records, isPending, error } = useRecords(w.table, w.filter);
  if (isPending) return <Skeleton variant="card" />;
  if (error) return <WidgetError title={w.title} error={error} />;

  const order = w.order ?? [];
  const rank = (v: string) =>
    order.includes(v) ? order.indexOf(v) : order.length;
  const sorted = groups(records, w.field).sort(
    (a, b) => rank(a.value) - rank(b.value),
  );
  return (
    <DonutChart
      title={w.title}
      totalLabel={w.totalLabel ?? "записей"}
      name="Записей"
      items={sorted.map((g) => {
        const tone: ChartTone | undefined = w.tones?.[g.value];
        return {
          label: w.labels?.[g.value] ?? (g.value || "не указано"),
          value: g.count,
          tone,
        };
      })}
    />
  );
};

// ---------- Предупреждение ----------

export const AlertBanner = ({ w }: { w: W<"alert"> }) => {
  const { records } = useRecords(w.table, w.filter);
  if (!records.length) return null;
  const shown = records.slice(0, 10);
  const list = shown
    .map((r) => {
      const name = String(r[w.show] ?? `#${r.id}`);
      return w.detail ? `${name} (${r[w.detail]}${w.detailUnit ?? ""})` : name;
    })
    .join(", ");
  const more =
    records.length > shown.length
      ? ` и ещё ${records.length - shown.length}`
      : "";
  return (
    <Banner
      tone="warn"
      icon="alert"
      title={w.title.replace("{count}", String(records.length))}
    >
      {`${list}${more}.${w.text ? ` ${w.text}` : ""}`}
    </Banner>
  );
};

// ---------- Последние записи ----------

export const LatestTable = ({ w }: { w: W<"latest"> }) => {
  const redirect = useRedirect();
  const { fieldLabel } = useLabels();
  const { schema } = useResourceSchema(w.table);
  const {
    data = [],
    isPending,
    error,
  } = useGetList(w.table, {
    sort: { field: w.sort, order: "DESC" },
    pagination: { page: 1, perPage: w.limit ?? 5 },
  });
  if (!schema) return <Skeleton variant="table" rows={w.limit ?? 5} />;
  const fields: FieldMeta[] = w.fields
    ? w.fields
        .map((n) => schema.fields.find((f) => f.name === n))
        .filter((f): f is FieldMeta => !!f)
    : listFields(schema).slice(0, 5);

  return (
    <>
      <Text as="section">{w.title}</Text>
      {error ? (
        <WidgetError title={w.title} error={error.message} />
      ) : isPending ? (
        <Skeleton variant="table" rows={w.limit ?? 5} columns={fields.length} />
      ) : (
        <Table
          rowKey="id"
          rows={data}
          empty="Записей пока нет"
          onRowClick={(row) => redirect("edit", w.table, row.id as Identifier)}
          columns={fields.map((f) => ({
            key: f.name,
            title: fieldLabel(w.table, f.name),
            align: isNumeric(f) ? ("right" as const) : undefined,
            render: (row: Record<string, unknown>) => (
              <FieldValue field={f} value={row[f.name]} />
            ),
          }))}
        />
      )}
    </>
  );
};
