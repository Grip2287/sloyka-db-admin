// src/resources/dashboard.tsx — главная страница «Обзор»: цифры, графики, последние заказы.
import { useGetList, useRedirect } from "ra-core";
import {
  Stack,
  PageHeader,
  Stats,
  Grid,
  BarChart,
  DonutChart,
  Banner,
  Table,
  Status,
  Text,
  Skeleton,
  Button,
} from "sloyka";
import { RouterLink, money, date, orderStatus } from "../ui/shared";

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

// Цвета кольцевой диаграммы. У DonutChart 4 тона: ok — зелёный, warn — жёлтый,
// crit — красный, off — серый. Пятый цвет — синий: его получает пункт БЕЗ тона,
// стоящий первым (цвет графиков --sl-viz-1). Поэтому «Оплачен» идёт первым и без tone.
const DONUT = [
  { id: "paid" }, // синий
  { id: "new", tone: "off" }, // серый
  { id: "shipped", tone: "warn" }, // жёлтый
  { id: "delivered", tone: "ok" }, // зелёный
  { id: "cancelled", tone: "crit" }, // красный
] as const;

export const Dashboard = () => {
  const redirect = useRedirect();
  const all = { page: 1, perPage: 1000 };
  const { data: orders = [], isPending } = useGetList("orders", {
    pagination: all,
    sort: { field: "date", order: "DESC" },
  });
  const { total: customersTotal = 0 } = useGetList("customers", {
    pagination: { page: 1, perPage: 1 },
  });
  const { data: products = [] } = useGetList("products", { pagination: all });

  if (isPending) return <Skeleton variant="card" />;

  const done = orders.filter((o) => o.status !== "cancelled");
  const revenue = done.reduce((s, o) => s + o.total, 0);

  // Выручка по месяцам текущего года (без отменённых)
  const year = new Date().getFullYear();
  const byMonth = MONTHS.map((_, m) =>
    done
      .filter((o) => {
        const d = new Date(o.date);
        return d.getFullYear() === year && d.getMonth() === m;
      })
      .reduce((s, o) => s + o.total, 0),
  );
  const lastMonth = Math.max(0, ...byMonth.map((v, i) => (v > 0 ? i : 0))) + 1;

  const lowStock = products.filter((p) => p.stock < 5);

  return (
    <Stack gap={4}>
      <PageHeader title="Обзор" />

      {lowStock.length > 0 && (
        <Banner
          tone="warn"
          icon="alert"
          title={`Заканчиваются товары: ${lowStock.length}`}
        >
          {`${lowStock.map((p) => `${p.name} (${p.stock} шт.)`).join(", ")}. Пополните склад.`}
        </Banner>
      )}

      <Stats
        items={[
          { label: "Заказов", value: orders.length },
          { label: "Выручка", value: money(revenue) },
          {
            label: "Средний чек",
            value: money(done.length ? Math.round(revenue / done.length) : 0),
          },
          { label: "Клиентов", value: customersTotal },
        ]}
      />

      <Grid columns={2}>
        <BarChart
          title="Выручка по месяцам"
          note={`${year} год, без отменённых заказов`}
          labels={MONTHS.slice(0, lastMonth)}
          values={byMonth.slice(0, lastMonth)}
          name="Выручка"
          unit=" ₽"
        />
        <DonutChart
          title="Заказы по статусам"
          totalLabel="заказов"
          name="Заказов"
          items={DONUT.map((d) => ({
            label: orderStatus(d.id).name,
            value: orders.filter((o) => o.status === d.id).length,
            tone: "tone" in d ? d.tone : undefined,
          }))}
        />
      </Grid>

      <Text as="section">Последние заказы</Text>
      <Table
        rowKey="id"
        rows={orders.slice(0, 5)}
        onRowClick={(r) => redirect("edit", "orders", r.id)}
        columns={[
          { key: "id", title: "№", width: "min" },
          { key: "date", title: "Дата", render: (r) => date(r.date) },
          {
            key: "total",
            title: "Сумма",
            align: "right",
            render: (r) => money(r.total),
          },
          {
            key: "status",
            title: "Статус",
            render: (r) => {
              const s = orderStatus(r.status);
              return <Status tone={s.tone}>{s.name}</Status>;
            },
          },
        ]}
      />
      <Button icon="journal" href="/orders" linkAs={RouterLink}>
        Все заказы
      </Button>
    </Stack>
  );
};
