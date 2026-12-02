// src/generic/GenericDashboard.tsx — главная страница: виджеты из config.dashboard и разделы.
import { useGetList } from "ra-core";
import { Stack, PageHeader, Grid, Card, Text, Button, Banner } from "sloyka";
import { useAdminConfig, type DashboardWidget } from "../config";
import { useLabels } from "../schema";
import { RouterLink } from "../ui/shared";
import {
  AlertBanner,
  BreakdownChart,
  ByMonthChart,
  LatestTable,
  TotalsRow,
} from "./DashboardWidgets";

const TableCard = ({ name }: { name: string }) => {
  const { resources } = useAdminConfig();
  const { tableLabel } = useLabels();
  const { total, isPending, error } = useGetList(name, {
    pagination: { page: 1, perPage: 1 },
  });
  return (
    <Card>
      <Card.Head
        title={tableLabel(name)}
        icon={resources[name]?.icon ?? "grid"}
      />
      <Text as="title">
        {error
          ? "ошибка"
          : isPending
            ? "…"
            : (total ?? 0).toLocaleString("ru-RU")}
      </Text>
      <Text tone="muted">записей</Text>
      <Card.Foot>
        <Button size="sm" href={`/${name}`} linkAs={RouterLink}>
          Открыть
        </Button>
      </Card.Foot>
    </Card>
  );
};

// Раскладка: предупреждения → плитки с числами → графики (по два в ряд) → последние записи.
// Виджеты разделов, которых нет в настройках, пропускаются.
const Widgets = ({ widgets }: { widgets: DashboardWidget[] }) => {
  const { resources } = useAdminConfig();
  const known = widgets.filter((w) => resources[w.table]);
  const of = <T extends DashboardWidget["type"]>(type: T) =>
    known.filter(
      (w): w is Extract<DashboardWidget, { type: T }> => w.type === type,
    );
  const charts = known.filter(
    (w) => w.type === "by-month" || w.type === "breakdown",
  );

  return (
    <>
      {of("alert").map((w, i) => (
        <AlertBanner key={`a${i}`} w={w} />
      ))}
      {of("total").length > 0 && <TotalsRow widgets={of("total")} />}
      {charts.length > 0 && (
        <Grid columns={charts.length > 1 ? 2 : 1}>
          {charts.map((w, i) =>
            w.type === "by-month" ? (
              <ByMonthChart key={`c${i}`} w={w} />
            ) : (
              <BreakdownChart
                key={`c${i}`}
                w={w as Extract<DashboardWidget, { type: "breakdown" }>}
              />
            ),
          )}
        </Grid>
      )}
      {of("latest").map((w, i) => (
        <LatestTable key={`l${i}`} w={w} />
      ))}
    </>
  );
};

export const GenericDashboard = () => {
  const config = useAdminConfig();
  const visible = Object.entries(config.resources)
    .filter(([, r]) => !r.hidden)
    .map(([name]) => name);

  return (
    <Stack gap={4}>
      <PageHeader title="Обзор" />
      {config.readOnly && (
        <Banner tone="warn" icon="info" title="Режим «только чтение»">
          Данные можно смотреть, но не менять.
        </Banner>
      )}
      {visible.length === 0 ? (
        <Banner tone="warn" icon="alert" title="Нет разделов для показа">
          Передайте разделы в SloykaAdmin: config.resources.
        </Banner>
      ) : (
        <>
          {config.dashboard && <Widgets widgets={config.dashboard} />}
          <Text as="section">Разделы</Text>
          <Grid columns="auto">
            {visible.map((name) => (
              <TableCard key={name} name={name} />
            ))}
          </Grid>
        </>
      )}
    </Stack>
  );
};
