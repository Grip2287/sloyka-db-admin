import { CoreAdmin, Resource } from "ra-core";
import { dataProvider } from "./dataProvider";
import { authProvider, getToken } from "./authProvider";
import { i18nProvider } from "./i18n";
import { isDemo } from "./config";
import { adminConfig } from "./admin.config";
import {
  loadMeta,
  MetaError,
  representation,
  setMetaError,
  tableLabel,
} from "./meta";
import { SloykaLayout } from "./layout/SloykaLayout";
import { SloykaLogin } from "./layout/SloykaLogin";
import { GenericList } from "./generic/GenericList";
import { GenericEdit, GenericCreate } from "./generic/GenericForm";
import { GenericDashboard } from "./generic/GenericDashboard";
import { Dashboard } from "./resources/dashboard";
import { OrderList, OrderEdit, OrderCreate } from "./resources/orders";
import {
  CustomerList,
  CustomerShow,
  CustomerEdit,
  CustomerCreate,
} from "./resources/customers";
import { ProductList, ProductEdit, ProductCreate } from "./resources/products";

// ---------- Демо-режим: свои экраны магазина, данные в браузере ----------
const demoResources = [
  <Resource
    key="orders"
    name="orders"
    list={OrderList}
    edit={OrderEdit}
    create={OrderCreate}
    options={{ label: "Заказы", slIcon: "journal" }}
    recordRepresentation={(r) => `Заказ №${r.id}`}
  />,
  <Resource
    key="customers"
    name="customers"
    list={CustomerList}
    show={CustomerShow}
    edit={CustomerEdit}
    create={CustomerCreate}
    options={{ label: "Клиенты", slIcon: "users" }}
    recordRepresentation={(r) => `${r.first_name} ${r.last_name}`}
  />,
  <Resource
    key="products"
    name="products"
    list={ProductList}
    edit={ProductEdit}
    create={ProductCreate}
    options={{ label: "Товары", slIcon: "layers" }}
    recordRepresentation="name"
  />,
];

// ---------- Режим сервера: разделы строятся по структуре вашей базы ----------
const resourcesFromDatabase = async () => {
  // Ядро вызывает эту функцию и до входа. Без токена сервер ответит 401 — не спрашиваем.
  if (!getToken()) return [];
  let meta;
  try {
    meta = await loadMeta();
    setMetaError(null);
  } catch (e) {
    if (e instanceof MetaError && e.status === 401) {
      // Токен устарел — на страницу входа
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.reload();
    }
    setMetaError(
      e instanceof Error ? e.message : "Не удалось получить структуру базы",
    );
    return [];
  }

  const order = adminConfig.order ?? [];
  const rank = (name: string) =>
    order.includes(name) ? order.indexOf(name) : order.length;
  const sorted = [...meta.resources].sort(
    (a, b) => rank(a.name) - rank(b.name),
  );

  return sorted.map((r) => {
    const cfg = adminConfig.tables?.[r.name];
    const custom = adminConfig.customScreens?.[r.name];
    return (
      <Resource
        key={r.name}
        name={r.name}
        list={custom?.list ?? GenericList}
        edit={custom?.edit ?? GenericEdit}
        create={meta.readOnly ? undefined : (custom?.create ?? GenericCreate)}
        show={custom?.show}
        options={{
          label: tableLabel(r.name),
          slIcon: cfg?.icon ?? "grid",
          hidden: cfg?.hidden,
        }}
        recordRepresentation={representation(r)}
      />
    );
  });
};

export const App = () => (
  <CoreAdmin
    dataProvider={dataProvider}
    authProvider={authProvider}
    i18nProvider={i18nProvider}
    layout={SloykaLayout}
    loginPage={SloykaLogin}
    dashboard={isDemo ? Dashboard : GenericDashboard}
    requireAuth
  >
    {isDemo ? demoResources : resourcesFromDatabase}
  </CoreAdmin>
);
