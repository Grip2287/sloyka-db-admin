// playground/src/resources/orders.tsx — раздел «Заказы»: список, правка, создание.
import { useState } from "react";
import {
  ListBase,
  EditBase,
  CreateBase,
  Form,
  useListContext,
  useRecordContext,
  useSaveContext,
  useEditContext,
  useGetMany,
  useDelete,
  useRedirect,
  required,
  minValue,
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
  Breadcrumbs,
  Card,
  Grid,
  Confirm,
  useToast,
} from "sloyka";
import {
  RouterLink,
  ListPagination,
  NothingFound,
  useSearchFilter,
  useSelectFilter,
  useSortSelect,
  NumberInput,
  SelectInput,
  DateInput,
  ReferenceSelectInput,
} from "sloyka-admin";
import {
  money,
  date,
  ORDER_STATUSES,
  orderStatus,
  filterOptions,
} from "../shop";

const fullName = (c?: { first_name: string; last_name: string }) =>
  c ? `${c.first_name} ${c.last_name}` : "…";

// ================= Список =================

const OrderFilters = () => {
  const [q, setQ] = useSearchFilter();
  const [status, setStatus] = useSelectFilter("status");
  const [sort, setSort] = useSortSelect();
  return (
    <Toolbar>
      <Search
        placeholder="Поиск по заказам"
        value={q}
        onChange={(v) => setQ(v)}
      />
      <Select
        aria-label="Статус"
        value={status}
        onChange={setStatus}
        options={filterOptions("Все статусы", ORDER_STATUSES)}
      />
      <Select
        aria-label="Сортировка"
        value={sort}
        onChange={setSort}
        options={[
          { value: "date:DESC", label: "Сначала новые" },
          { value: "date:ASC", label: "Сначала старые" },
          { value: "total:DESC", label: "Сначала дорогие" },
          { value: "total:ASC", label: "Сначала дешёвые" },
        ]}
      />
      <Toolbar.End>
        <Button
          variant="primary"
          icon="plus"
          href="/orders/create"
          linkAs={RouterLink}
        >
          Новый заказ
        </Button>
      </Toolbar.End>
    </Toolbar>
  );
};

const OrdersTable = () => {
  const { data = [], isPending } = useListContext();
  const redirect = useRedirect();

  // Клиенты и товары текущей страницы — одним запросом на раздел, а не на каждую строку.
  const customerIds = [...new Set(data.map((o) => o.customer_id))];
  const productIds = [...new Set(data.map((o) => o.product_id))];
  const { data: customers = [] } = useGetMany(
    "customers",
    { ids: customerIds },
    { enabled: customerIds.length > 0 },
  );
  const { data: products = [] } = useGetMany(
    "products",
    { ids: productIds },
    { enabled: productIds.length > 0 },
  );

  if (isPending) return <Skeleton variant="table" rows={10} columns={6} />;

  return (
    <Table
      rowKey="id"
      rows={data}
      empty={<NothingFound />}
      onRowClick={(r) => redirect("edit", "orders", r.id)}
      columns={[
        { key: "id", title: "№", width: "min" },
        {
          key: "date",
          title: "Дата",
          width: "min",
          render: (r) => date(r.date),
        },
        {
          key: "customer",
          title: "Клиент",
          render: (r) => (
            <Text inline weight="strong">
              {fullName(customers.find((c) => c.id === r.customer_id))}
            </Text>
          ),
        },
        {
          key: "product",
          title: "Товар",
          render: (r) =>
            products.find((p) => p.id === r.product_id)?.name ?? "…",
        },
        { key: "quantity", title: "Кол-во", align: "right", width: "min" },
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
  );
};

const OrderListView = () => {
  const { total } = useListContext();
  return (
    <Stack gap={4}>
      <PageHeader
        title="Заказы"
        aside={
          total != null ? <Text tone="muted">Всего: {total}</Text> : undefined
        }
      />
      <OrderFilters />
      <OrdersTable />
      <ListPagination />
    </Stack>
  );
};

export const OrderList = () => (
  <ListBase sort={{ field: "date", order: "DESC" }} perPage={10}>
    <OrderListView />
  </ListBase>
);

// ================= Форма (правка и создание) =================

const OrderFormView = ({ mode }: { mode: "edit" | "create" }) => {
  const record = useRecordContext();
  const { saving } = useSaveContext();
  const [deleteOne, { isPending: deleting }] = useDelete();
  const [askDelete, setAskDelete] = useState(false);
  const redirect = useRedirect();
  const toast = useToast();

  if (mode === "edit" && !record) return <Skeleton variant="card" />;

  const title = mode === "edit" ? `Заказ №${record?.id}` : "Новый заказ";
  const s = record ? orderStatus(record.status) : undefined;

  const remove = () =>
    deleteOne(
      "orders",
      { id: record!.id, previousData: record },
      {
        mutationMode: "pessimistic",
        onSuccess: () => {
          toast.ok(`${title} удалён`);
          redirect("list", "orders");
        },
        onError: () => toast.crit("Не удалось удалить заказ"),
      },
    );

  return (
    <Stack gap={4}>
      <Breadcrumbs
        linkAs={RouterLink}
        items={[
          { label: "Заказы", href: "/orders", icon: "journal" },
          { label: title },
        ]}
      />
      <PageHeader
        title={title}
        aside={
          mode === "edit" && s ? (
            <Status tone={s.tone}>{s.name}</Status>
          ) : undefined
        }
      />

      <Form>
        <Card>
          <Grid columns={2}>
            <ReferenceSelectInput
              source="customer_id"
              reference="customers"
              label="Клиент"
              validate={required()}
            />
            <ReferenceSelectInput
              source="product_id"
              reference="products"
              label="Товар"
              validate={required()}
            />
            <NumberInput
              source="quantity"
              label="Количество"
              validate={[required(), minValue(1)]}
              defaultValue={1}
            />
            <NumberInput
              source="total"
              label="Сумма, ₽"
              validate={[required(), minValue(0)]}
            />
            <SelectInput
              source="status"
              label="Статус"
              choices={ORDER_STATUSES}
              validate={required()}
              defaultValue="new"
            />
            <DateInput
              source="date"
              label="Дата"
              validate={required()}
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
          </Grid>
          <Card.Foot>
            <Button type="submit" variant="primary" icon="check" busy={saving}>
              Сохранить
            </Button>
            <Button href="/orders" linkAs={RouterLink}>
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

      {mode === "edit" && (
        <Confirm
          title={`Удалить ${title.toLowerCase()}?`}
          open={askDelete}
          onOpenChange={setAskDelete}
          confirmLabel="Удалить"
          onConfirm={remove}
        >
          Заказ исчезнет из списка и из карточки клиента. Отменить это нельзя.
        </Confirm>
      )}
    </Stack>
  );
};

const OrderEditPage = () => {
  const { isPending } = useEditContext();
  return isPending ? (
    <Skeleton variant="card" />
  ) : (
    <OrderFormView mode="edit" />
  );
};

export const OrderEdit = () => (
  <EditBase mutationMode="pessimistic" redirect="list">
    <OrderEditPage />
  </EditBase>
);

export const OrderCreate = () => (
  <CreateBase redirect="list">
    <OrderFormView mode="create" />
  </CreateBase>
);
