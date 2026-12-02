// sloyka-admin — админка на ra-core и Sloyka одним React-компонентом.
export { SloykaAdmin, type SloykaAdminProps } from "./SloykaAdmin";
export {
  defineConfig,
  useAdminConfig,
  type AdminConfig,
  type ResourceConfig,
  type ResourceScreens,
  type FieldConfig,
  type FieldType,
  type DashboardWidget,
  type Filter,
  type ChartTone,
} from "./config";

// Автоматические экраны — можно взять за основу своих
export { GenericList, listFields } from "./generic/GenericList";
export { GenericEdit, GenericCreate } from "./generic/GenericForm";
export { GenericDashboard } from "./generic/GenericDashboard";
export { FieldValue, FieldInput } from "./generic/fields";
export {
  useResourceSchema,
  useLabels,
  guessType,
  type FieldMeta,
  type ResourceMeta,
} from "./schema";

// Каркас
export { SloykaLayout } from "./layout/SloykaLayout";
export { SloykaLogin } from "./layout/SloykaLogin";
export { i18nProvider } from "./i18n";

// Детали для своих экранов: поля форм и помощники списков
export * from "./inputs";
export {
  RouterLink,
  NotificationBridge,
  ListPagination,
  NothingFound,
  useSearchFilter,
  useSelectFilter,
  useSortSelect,
} from "./ui/shared";
