// src/generic/GenericList.tsx — список любого раздела: поиск, фильтры, сортировка, страницы.
import {
  ListBase,
  useListContext,
  useRedirect,
  useResourceContext,
  type Identifier,
} from "ra-core";
import {
  Stack,
  PageHeader,
  Toolbar,
  Search,
  Select,
  Button,
  Table,
  Skeleton,
  Text,
  Empty,
} from "sloyka";
import { useAdminConfig } from "../config";
import {
  useLabels,
  useResourceSchema,
  type FieldMeta,
  type ResourceMeta,
} from "../schema";
import {
  RouterLink,
  ListPagination,
  NothingFound,
  useSearchFilter,
  useSelectFilter,
  useSortSelect,
} from "../ui/shared";
import { FieldValue, isNumeric } from "./fields";

const LIST_SKIP = new Set(["text", "json"]);

export const listFields = (r: ResourceMeta, chosen?: string[]): FieldMeta[] => {
  if (chosen)
    return chosen
      .map((n) => r.fields.find((f) => f.name === n))
      .filter((f): f is FieldMeta => !!f);
  const pk = r.fields.find((f) => f.name === "id");
  const rest = r.fields.filter(
    (f) => f.name !== "id" && !LIST_SKIP.has(f.type),
  );
  return [...(pk ? [pk] : []), ...rest].slice(0, 6);
};

// Фильтр-выпадающий список для поля «да/нет» или перечисления
const ChoiceFilter = ({
  table,
  field,
}: {
  table: string;
  field: FieldMeta;
}) => {
  const [value, setValue] = useSelectFilter(field.name);
  const { fieldLabel } = useLabels();
  const label = fieldLabel(table, field.name);
  const options =
    field.type === "boolean"
      ? [
          { value: "true", label: "Да" },
          { value: "false", label: "Нет" },
        ]
      : (field.choices ?? []).map((c) => ({ value: c, label: c }));
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={setValue}
      options={[{ value: "", label: `${label}: все` }, ...options]}
    />
  );
};

const Filters = ({ r, fields }: { r: ResourceMeta; fields: FieldMeta[] }) => {
  const [q, setQ] = useSearchFilter();
  const [sort, setSort] = useSortSelect();
  const canSearch = r.fields.some((f) =>
    ["string", "text", "enum"].includes(f.type),
  );
  const choiceFields = r.fields
    .filter((f) => f.type === "boolean" || (f.type === "enum" && f.choices))
    .slice(0, 2);
  const readOnly = r.readOnly;
  const { fieldLabel } = useLabels();

  const sortOptions = fields.flatMap((f) => {
    const label = fieldLabel(r.name, f.name);
    const field = f.name;
    return [
      { value: `${field}:ASC`, label: `${label} ↑` },
      { value: `${field}:DESC`, label: `${label} ↓` },
    ];
  });

  return (
    <Toolbar>
      {canSearch && (
        <Search placeholder="Поиск" value={q} onChange={(v) => setQ(v)} />
      )}
      {choiceFields.map((f) => (
        <ChoiceFilter key={f.name} table={r.name} field={f} />
      ))}
      <Select
        aria-label="Сортировка"
        value={sort}
        onChange={setSort}
        options={sortOptions}
      />
      {!readOnly && (
        <Toolbar.End>
          <Button
            variant="primary"
            icon="plus"
            href={`/${r.name}/create`}
            linkAs={RouterLink}
          >
            Добавить
          </Button>
        </Toolbar.End>
      )}
    </Toolbar>
  );
};

const ListView = ({ r }: { r: ResourceMeta }) => {
  const { data = [], isPending, total, error } = useListContext();
  const redirect = useRedirect();
  const { resources } = useAdminConfig();
  const { tableLabel, fieldLabel } = useLabels();
  const fields = listFields(r, resources[r.name]?.listFields);

  return (
    <Stack gap={4}>
      <PageHeader
        title={tableLabel(r.name)}
        aside={
          total != null ? <Text tone="muted">Всего: {total}</Text> : undefined
        }
      />
      <Filters r={r} fields={fields} />
      {error ? (
        <Empty
          icon="alert"
          title="Не удалось загрузить данные"
          text={error.message}
        />
      ) : isPending ? (
        <Skeleton variant="table" rows={10} columns={fields.length} />
      ) : (
        <Table
          rowKey="id"
          rows={data}
          empty={<NothingFound />}
          onRowClick={(row) => redirect("edit", r.name, row.id as Identifier)}
          columns={fields.map((f) => ({
            key: f.name,
            title: fieldLabel(r.name, f.name),
            align: isNumeric(f) ? ("right" as const) : undefined,
            width: f.name === "id" ? ("min" as const) : undefined,
            render: (row: Record<string, unknown>) => (
              <FieldValue field={f} value={row[f.name]} />
            ),
          }))}
        />
      )}
      <ListPagination />
    </Stack>
  );
};

export const GenericList = () => {
  const name = useResourceContext() ?? "";
  const { schema: r, isPending, error } = useResourceSchema(name);
  if (isPending) return <Skeleton variant="table" rows={10} />;
  if (error)
    return (
      <Empty
        icon="alert"
        title="Не удалось загрузить данные"
        text={(error as Error).message}
      />
    );
  if (!r) return <Empty icon="alert" title={`Раздел «${name}» не найден`} />;
  return (
    <ListBase sort={{ field: "id", order: "DESC" }} perPage={20}>
      <ListView r={r} />
    </ListBase>
  );
};
