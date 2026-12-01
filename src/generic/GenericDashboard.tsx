// src/generic/GenericDashboard.tsx — обзор рабочей базы: сколько записей в каждой таблице.
import { useGetList } from "ra-core";
import {
  Stack,
  PageHeader,
  Grid,
  Card,
  Text,
  Button,
  Banner,
  KeyValue,
  type IconName,
} from "sloyka";
import { adminConfig } from "../admin.config";
import { getMeta, getMetaError, tableLabel } from "../meta";
import { RouterLink } from "../ui/shared";

const TableCard = ({ name }: { name: string }) => {
  const { total, isPending, error } = useGetList(name, {
    pagination: { page: 1, perPage: 1 },
  });
  return (
    <Card>
      <Card.Head
        title={tableLabel(name)}
        icon={(adminConfig.tables?.[name]?.icon ?? "grid") as IconName}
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

export const GenericDashboard = () => {
  const meta = getMeta();
  const visible = (meta?.resources ?? []).filter(
    (r) => !adminConfig.tables?.[r.name]?.hidden,
  );
  const skipped = Object.entries(meta?.skipped ?? {});
  const error = getMetaError();

  if (error) {
    return (
      <Stack gap={4}>
        <PageHeader title="Обзор" />
        <Banner tone="crit" icon="alert" title="Нет связи с базой">
          {`${error} Проверьте, что сервер запущен и VITE_API_URL в .env указывает на него.`}
        </Banner>
      </Stack>
    );
  }

  return (
    <Stack gap={4}>
      <PageHeader title="Обзор" />
      {meta?.readOnly && (
        <Banner tone="warn" icon="info" title="Режим «только чтение»">
          Сервер запущен с READ_ONLY=true: данные можно смотреть, но не менять.
        </Banner>
      )}
      {visible.length === 0 ? (
        <Banner tone="warn" icon="alert" title="В базе нет таблиц для показа">
          Проверьте DATABASE_URL и TABLES в server/.env.
        </Banner>
      ) : (
        <Grid columns="auto">
          {visible.map((r) => (
            <TableCard key={r.name} name={r.name} />
          ))}
        </Grid>
      )}
      {skipped.length > 0 && (
        <Card>
          <Card.Head title="Не показаны" icon="info" />
          <KeyValue items={skipped.map(([name, why]) => [name, why])} />
        </Card>
      )}
    </Stack>
  );
};
