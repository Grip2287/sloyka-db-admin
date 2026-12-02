// playground/src/resources/customers.tsx — раздел «Клиенты»: список, карточка, правка, создание.
import { useState } from "react";
import {
  ListBase,
  ShowBase,
  EditBase,
  CreateBase,
  Form,
  useListContext,
  useRecordContext,
  useSaveContext,
  useShowContext,
  useEditContext,
  useGetList,
  useDelete,
  useRedirect,
  required,
  email,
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
  Status,
  Text,
  Tag,
  Breadcrumbs,
  Card,
  Grid,
  KeyValue,
  Stats,
  Confirm,
  Empty,
  useToast,
} from "sloyka";
import {
  RouterLink,
  ListPagination,
  NothingFound,
  useSearchFilter,
  useSelectFilter,
  useSortSelect,
  TextInput,
  SelectInput,
  SwitchInput,
  DateInput,
} from "sloyka-admin";
import { money, date, orderStatus, filterOptions, CITIES } from "../shop";

const fullName = (r?: Record<string, unknown>) =>
  r ? `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() : "";

// ================= Список =================

const CustomerFilters = () => {
  const [q, setQ] = useSearchFilter();
  const [city, setCity] = useSelectFilter("city");
  const [sort, setSort] = useSortSelect();
  const { filterValues, setFilters } = useListContext();

  return (
    <Toolbar>
      <Search
        placeholder="Имя, фамилия или email"
        value={q}
        onChange={(v) => setQ(v)}
      />
      <Select
        aria-label="Город"
        value={city}
        onChange={setCity}
        options={filterOptions("Все города", CITIES)}
      />
      <Select
        aria-label="VIP"
        value={filterValues.vip ? "vip" : ""}
        onChange={(v) =>
          setFilters(
            { ...filterValues, vip: v === "vip" ? true : undefined },
            undefined,
            false,
          )
        }
        options={[
          { value: "", label: "Все клиенты" },
          { value: "vip", label: "Только VIP" },
        ]}
      />
      <Select
        aria-label="Сортировка"
        value={sort}
        onChange={setSort}
        options={[
          { value: "last_name:ASC", label: "По фамилии" },
          { value: "registered_at:DESC", label: "Сначала новые" },
          { value: "registered_at:ASC", label: "Сначала давние" },
        ]}
      />
      <Toolbar.End>
        <Button
          variant="primary"
          icon="plus"
          href="/customers/create"
          linkAs={RouterLink}
        >
          Новый клиент
        </Button>
      </Toolbar.End>
    </Toolbar>
  );
};

const CustomersTable = () => {
  const { data = [], isPending } = useListContext();
  const redirect = useRedirect();
  if (isPending) return <Skeleton variant="table" rows={10} columns={5} />;

  return (
    <Table
      rowKey="id"
      rows={data}
      empty={<NothingFound />}
      onRowClick={(r) => redirect("show", "customers", r.id)}
      columns={[
        {
          key: "name",
          title: "Клиент",
          render: (r) => (
            <Text inline weight="strong">
              {fullName(r)}
            </Text>
          ),
        },
        { key: "email", title: "Email" },
        { key: "city", title: "Город" },
        {
          key: "vip",
          title: "Статус",
          width: "min",
          render: (r) =>
            r.vip ? <Tag tone="solid">VIP</Tag> : <Tag>Обычный</Tag>,
        },
        {
          key: "registered_at",
          title: "С нами с",
          width: "min",
          render: (r) => date(r.registered_at),
        },
      ]}
    />
  );
};

const CustomerListView = () => {
  const { total } = useListContext();
  return (
    <Stack gap={4}>
      <PageHeader
        title="Клиенты"
        aside={
          total != null ? <Text tone="muted">Всего: {total}</Text> : undefined
        }
      />
      <CustomerFilters />
      <CustomersTable />
      <ListPagination />
    </Stack>
  );
};

export const CustomerList = () => (
  <ListBase sort={{ field: "last_name", order: "ASC" }} perPage={10}>
    <CustomerListView />
  </ListBase>
);

// ================= Карточка клиента =================

const CustomerShowView = () => {
  const { record, isPending } = useShowContext();
  const redirect = useRedirect();
  const { data: orders = [], isPending: ordersPending } = useGetList(
    "orders",
    {
      filter: { customer_id: record?.id },
      sort: { field: "date", order: "DESC" },
      pagination: { page: 1, perPage: 100 },
    },
    { enabled: record?.id != null },
  );

  if (isPending || !record) return <Skeleton variant="card" />;

  const paid = orders.filter((o) => o.status !== "cancelled");
  const sum = paid.reduce((s, o) => s + o.total, 0);

  return (
    <Stack gap={4}>
      <Breadcrumbs
        linkAs={RouterLink}
        items={[
          { label: "Клиенты", href: "/customers", icon: "users" },
          { label: fullName(record) },
        ]}
      />
      <PageHeader
        title={fullName(record)}
        aside={record.vip ? <Tag tone="solid">VIP</Tag> : undefined}
      />

      <Stats
        items={[
          { label: "Заказов", value: orders.length },
          { label: "Сумма покупок", value: money(sum) },
          {
            label: "Средний чек",
            value: money(paid.length ? Math.round(sum / paid.length) : 0),
          },
        ]}
      />

      <Card>
        <Card.Head title="Контакты" icon="user" />
        <KeyValue
          items={[
            ["Email", record.email],
            ["Город", record.city ?? "—"],
            ["Клиент с", date(record.registered_at)],
          ]}
        />
        <Card.Foot>
          <Button
            icon="edit"
            href={`/customers/${record.id}`}
            linkAs={RouterLink}
          >
            Редактировать
          </Button>
        </Card.Foot>
      </Card>

      <Text as="section">Заказы клиента</Text>
      {ordersPending ? (
        <Skeleton variant="table" rows={4} columns={4} />
      ) : (
        <Table
          rowKey="id"
          rows={orders}
          empty={<Empty icon="journal" title="Заказов пока нет" />}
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
      )}
    </Stack>
  );
};

export const CustomerShow = () => (
  <ShowBase>
    <CustomerShowView />
  </ShowBase>
);

// ================= Форма (правка и создание) =================

const CustomerFormView = ({ mode }: { mode: "edit" | "create" }) => {
  const record = useRecordContext();
  const { saving } = useSaveContext();
  const [deleteOne, { isPending: deleting }] = useDelete();
  const [askDelete, setAskDelete] = useState(false);
  const redirect = useRedirect();
  const toast = useToast();

  const title = mode === "edit" ? fullName(record) : "Новый клиент";
  const crumbs =
    mode === "edit"
      ? [
          { label: "Клиенты", href: "/customers", icon: "users" as const },
          { label: title, href: `/customers/${record?.id}/show` },
          { label: "Правка" },
        ]
      : [
          { label: "Клиенты", href: "/customers", icon: "users" as const },
          { label: title },
        ];

  const remove = () =>
    deleteOne(
      "customers",
      { id: record!.id, previousData: record },
      {
        mutationMode: "pessimistic",
        onSuccess: () => {
          toast.ok(`Клиент ${title} удалён`);
          redirect("list", "customers");
        },
        onError: () => toast.crit("Не удалось удалить клиента"),
      },
    );

  return (
    <Stack gap={4}>
      <Breadcrumbs linkAs={RouterLink} items={crumbs} />
      <PageHeader title={title} />

      <Form>
        <Card>
          <Grid columns={2}>
            <TextInput source="first_name" label="Имя" validate={required()} />
            <TextInput
              source="last_name"
              label="Фамилия"
              validate={required()}
            />
            <TextInput
              source="email"
              label="Email"
              type="email"
              validate={[required(), email()]}
            />
            <SelectInput source="city" label="Город" choices={CITIES} />
            <DateInput
              source="registered_at"
              label="Клиент с"
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
            <SwitchInput source="vip" label="VIP-клиент" />
          </Grid>
          <Card.Foot>
            <Button type="submit" variant="primary" icon="check" busy={saving}>
              Сохранить
            </Button>
            <Button
              href={
                mode === "edit" ? `/customers/${record?.id}/show` : "/customers"
              }
              linkAs={RouterLink}
            >
              Отмена
            </Button>
            {mode === "edit" && (
              <Button
                type="button"
                variant="danger"
                busy={deleting}
                onClick={() => setAskDelete(true)}
              >
                Удалить
              </Button>
            )}
          </Card.Foot>
        </Card>
      </Form>

      {mode === "edit" && record && (
        <Confirm
          title={`Удалить клиента «${title}»?`}
          open={askDelete}
          onOpenChange={setAskDelete}
          confirmLabel="Удалить"
          requireText={record.last_name}
          onConfirm={remove}
        >
          Его заказы останутся, но без имени клиента. Для подтверждения введите
          фамилию.
        </Confirm>
      )}
    </Stack>
  );
};

const CustomerEditPage = () => {
  const { isPending } = useEditContext();
  return isPending ? (
    <Skeleton variant="card" />
  ) : (
    <CustomerFormView mode="edit" />
  );
};

export const CustomerEdit = () => (
  <EditBase mutationMode="pessimistic" redirect="show">
    <CustomerEditPage />
  </EditBase>
);

export const CustomerCreate = () => (
  <CreateBase redirect="show">
    <CustomerFormView mode="create" />
  </CreateBase>
);
