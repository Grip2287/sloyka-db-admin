// src/SloykaAdmin.tsx — админка одним компонентом. Вставляется в любой React-проект:
//
//   <Route path="/admin/*" element={
//     <SloykaAdmin basename="/admin" dataProvider={dataProvider} config={config} />
//   } />
//
// Без роутера в проекте админка заведёт свой (адреса вида #/orders).
import type { ReactNode } from "react";
import {
  CoreAdmin,
  Resource,
  type AuthProvider,
  type DashboardComponent,
  type DataProvider,
  type I18nProvider,
} from "ra-core";
import { ThemeProvider, ToastProvider } from "sloyka";
import { ConfigProvider, type AdminConfig } from "./config";
import { representation, useLabels } from "./schema";
import { i18nProvider as ruI18n } from "./i18n";
import { SloykaLayout } from "./layout/SloykaLayout";
import { SloykaLogin } from "./layout/SloykaLogin";
import { GenericList } from "./generic/GenericList";
import { GenericEdit, GenericCreate } from "./generic/GenericForm";
import { GenericDashboard } from "./generic/GenericDashboard";

export interface SloykaAdminProps {
  /** Откуда брать данные: ra-data-simple-rest, ra-data-json-server, свой провайдер… */
  dataProvider: DataProvider;
  /** Разделы, подписи, главная страница. */
  config: AdminConfig;
  /** Вход. Без него админка открывается без логина (защитите адрес сами). */
  authProvider?: AuthProvider;
  /** Путь, на котором стоит админка в вашем роутере, например "/admin". */
  basename?: string;
  /** Своя главная страница вместо виджетов из config.dashboard. */
  dashboard?: DashboardComponent;
  /** Тексты интерфейса ядра. По умолчанию — русский. */
  i18nProvider?: I18nProvider;
  /** false — не оборачивать в ThemeProvider/ToastProvider Sloyka (если они уже есть в проекте). */
  withProviders?: boolean;
  /** Дополнительные <Resource> или <CustomRoutes> ra-core. */
  children?: ReactNode;
}

const resourceElements = (
  config: AdminConfig,
  tableLabel: (name: string) => string,
) =>
  Object.entries(config.resources).map(([name, r]) => {
    const readOnly = Boolean(config.readOnly || r.readOnly);
    return (
      <Resource
        key={name}
        name={name}
        list={r.list ?? GenericList}
        edit={r.edit ?? GenericEdit}
        create={readOnly ? undefined : (r.create ?? GenericCreate)}
        show={r.show}
        options={{
          label: tableLabel(name),
          slIcon: r.icon ?? "grid",
          hidden: r.hidden,
        }}
        recordRepresentation={representation(r.fields, r.recordRepresentation)}
      />
    );
  });

const Admin = ({
  dataProvider,
  config,
  authProvider,
  basename,
  dashboard,
  i18nProvider = ruI18n,
  children,
}: SloykaAdminProps) => {
  const { tableLabel } = useLabels();
  return (
    <CoreAdmin
      dataProvider={dataProvider}
      authProvider={authProvider}
      i18nProvider={i18nProvider}
      basename={basename}
      layout={SloykaLayout}
      loginPage={authProvider ? SloykaLogin : false}
      dashboard={dashboard ?? GenericDashboard}
      requireAuth={Boolean(authProvider)}
    >
      {resourceElements(config, tableLabel)}
      {children}
    </CoreAdmin>
  );
};

export const SloykaAdmin = ({
  withProviders = true,
  ...props
}: SloykaAdminProps) => {
  const admin = (
    <ConfigProvider value={props.config}>
      <Admin {...props} />
    </ConfigProvider>
  );
  return withProviders ? (
    <ThemeProvider>
      <ToastProvider>{admin}</ToastProvider>
    </ThemeProvider>
  ) : (
    admin
  );
};
