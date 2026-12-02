// playground/src/resources/products.tsx — раздел «Товары»: список, правка, создание.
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
  Tag,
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
  TextInput,
  NumberInput,
  SelectInput,
} from "sloyka-admin";
import { money, filterOptions, CATEGORIES } from "../shop";

// Остаток на складе: 0 — нет, меньше 10 — мало, иначе — в наличии.
export const StockStatus = ({ stock }: { stock: number }) =>
  stock === 0 ? (
    <Status tone="crit">Нет в наличии</Status>
  ) : stock < 10 ? (
    <Status tone="warn">Мало · {stock} шт.</Status>
  ) : (
    <Status tone="ok">{stock} шт.</Status>
  );

// ================= Список =================

const ProductFilters = () => {
  const [q, setQ] = useSearchFilter();
  const [category, setCategory] = useSelectFilter("category");
  const [sort, setSort] = useSortSelect();
  return (
    <Toolbar>
      <Search placeholder="Поиск товара" value={q} onChange={(v) => setQ(v)} />
      <Select
        aria-label="Категория"
        value={category}
        onChange={setCategory}
        options={filterOptions("Все категории", CATEGORIES)}
      />
      <Select
        aria-label="Сортировка"
        value={sort}
        onChange={setSort}
        options={[
          { value: "name:ASC", label: "По названию" },
          { value: "price:ASC", label: "Сначала дешёвые" },
          { value: "price:DESC", label: "Сначала дорогие" },
          { value: "stock:ASC", label: "Меньше всего на складе" },
        ]}
      />
      <Toolbar.End>
        <Button
          variant="primary"
          icon="plus"
          href="/products/create"
          linkAs={RouterLink}
        >
          Новый товар
        </Button>
      </Toolbar.End>
    </Toolbar>
  );
};

const ProductsTable = () => {
  const { data = [], isPending } = useListContext();
  const redirect = useRedirect();
  if (isPending) return <Skeleton variant="table" rows={10} columns={4} />;

  return (
    <Table
      rowKey="id"
      rows={data}
      empty={<NothingFound />}
      onRowClick={(r) => redirect("edit", "products", r.id)}
      columns={[
        {
          key: "name",
          title: "Товар",
          render: (r) => (
            <Text inline weight="strong">
              {r.name}
            </Text>
          ),
        },
        {
          key: "category",
          title: "Категория",
          render: (r) => <Tag>{r.category}</Tag>,
        },
        {
          key: "price",
          title: "Цена",
          align: "right",
          render: (r) => money(r.price),
        },
        {
          key: "stock",
          title: "Склад",
          render: (r) => <StockStatus stock={r.stock} />,
        },
      ]}
    />
  );
};

const ProductListView = () => {
  const { total } = useListContext();
  return (
    <Stack gap={4}>
      <PageHeader
        title="Товары"
        aside={
          total != null ? <Text tone="muted">Всего: {total}</Text> : undefined
        }
      />
      <ProductFilters />
      <ProductsTable />
      <ListPagination />
    </Stack>
  );
};

export const ProductList = () => (
  <ListBase sort={{ field: "name", order: "ASC" }} perPage={10}>
    <ProductListView />
  </ListBase>
);

// ================= Форма (правка и создание) =================

const ProductFormView = ({ mode }: { mode: "edit" | "create" }) => {
  const record = useRecordContext();
  const { saving } = useSaveContext();
  const [deleteOne, { isPending: deleting }] = useDelete();
  const [askDelete, setAskDelete] = useState(false);
  const redirect = useRedirect();
  const toast = useToast();

  const title = mode === "edit" ? String(record?.name ?? "") : "Новый товар";

  const remove = () =>
    deleteOne(
      "products",
      { id: record!.id, previousData: record },
      {
        mutationMode: "pessimistic",
        onSuccess: () => {
          toast.ok(`Товар «${title}» удалён`);
          redirect("list", "products");
        },
        onError: () => toast.crit("Не удалось удалить товар"),
      },
    );

  return (
    <Stack gap={4}>
      <Breadcrumbs
        linkAs={RouterLink}
        items={[
          { label: "Товары", href: "/products", icon: "layers" },
          { label: title },
        ]}
      />
      <PageHeader
        title={title}
        aside={
          mode === "edit" && record ? (
            <StockStatus stock={record.stock} />
          ) : undefined
        }
      />

      <Form>
        <Card>
          <Grid columns={2}>
            <TextInput source="name" label="Название" validate={required()} />
            <SelectInput
              source="category"
              label="Категория"
              choices={CATEGORIES}
              validate={required()}
            />
            <NumberInput
              source="price"
              label="Цена, ₽"
              validate={[required(), minValue(0)]}
            />
            <NumberInput
              source="stock"
              label="На складе, шт."
              validate={[required(), minValue(0)]}
              defaultValue={0}
            />
          </Grid>
          <Card.Foot>
            <Button type="submit" variant="primary" icon="check" busy={saving}>
              Сохранить
            </Button>
            <Button href="/products" linkAs={RouterLink}>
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
          title={`Удалить товар «${title}»?`}
          open={askDelete}
          onOpenChange={setAskDelete}
          confirmLabel="Удалить"
          onConfirm={remove}
        >
          Товар пропадёт из каталога. Старые заказы с ним останутся. Отменить
          это нельзя.
        </Confirm>
      )}
    </Stack>
  );
};

const ProductEditPage = () => {
  const { isPending } = useEditContext();
  return isPending ? (
    <Skeleton variant="card" />
  ) : (
    <ProductFormView mode="edit" />
  );
};

export const ProductEdit = () => (
  <EditBase mutationMode="pessimistic" redirect="list">
    <ProductEditPage />
  </EditBase>
);

export const ProductCreate = () => (
  <CreateBase redirect="list">
    <ProductFormView mode="create" />
  </CreateBase>
);
