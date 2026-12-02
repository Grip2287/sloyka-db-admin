// src/config.ts — настройки админки. Всё необязательно: без настроек разделы и поля
// строятся по самим данным, которые отдаёт ваш dataProvider.
import { createContext, useContext, type ComponentType } from "react";
import type { IconName } from "sloyka";

export type FieldType =
  | "string"
  | "text"
  | "integer"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "enum"
  | "json";

/** Описание поля. Можно указать только подпись строкой: `{ total: "Сумма" }`. */
export interface FieldConfig {
  /** Подпись поля. По умолчанию — имя поля. */
  label?: string;
  /** Тип поля. По умолчанию угадывается по данным. */
  type?: FieldType;
  /** Обязательное поле в форме. */
  required?: boolean;
  /** Поле только для просмотра. */
  readOnly?: boolean;
  /** Максимальная длина текста. */
  maxLength?: number;
  /** Варианты значения (для type: "enum"). */
  choices?: string[];
  /** Раздел, на который ссылается поле: `customer_id` → "customers". Поля `*_id` связываются сами. */
  reference?: string;
}

/** Свои экраны вместо автоматических. */
export interface ResourceScreens {
  list?: ComponentType;
  edit?: ComponentType;
  create?: ComponentType;
  show?: ComponentType;
}

export interface ResourceConfig extends ResourceScreens {
  /** Название раздела в меню. По умолчанию — имя ресурса. */
  label?: string;
  /** Иконка Sloyka в меню: "users", "journal", "layers", "grid"… */
  icon?: IconName;
  /** Поля: { имя_поля: "Подпись" } или { имя_поля: { label, type, required, reference… } }. */
  fields?: Record<string, string | FieldConfig>;
  /** Какие поля и в каком порядке показывать в таблице списка. По умолчанию — первые 6. */
  listFields?: string[];
  /** Как называть одну запись (в заголовках и выпадающих списках): имя поля или функция. */
  recordRepresentation?: string | ((record: Record<string, unknown>) => string);
  /** Скрыть раздел из меню. */
  hidden?: boolean;
  /** Только просмотр для этого раздела. */
  readOnly?: boolean;
}

/** Условия отбора: {"status": "paid"}, {"status!": "cancelled"}, {"stock<": 5}, {"date>=": "2026-01-01"} */
export type Filter = Record<string, unknown>;
export type ChartTone = "ok" | "warn" | "crit" | "off";

/** Виджеты главной страницы. Считаются в браузере по записям из dataProvider. */
export type DashboardWidget =
  /** Плитка с числом: количество записей, сумма или среднее поля `value`. */
  | {
      type: "total";
      table: string;
      title: string;
      value?: string;
      show?: "count" | "sum" | "avg";
      unit?: string;
      filter?: Filter;
    }
  /** Столбики по месяцам: количество записей или сумма поля `value`. */
  | {
      type: "by-month";
      table: string;
      title: string;
      date: string;
      value?: string;
      months?: number;
      unit?: string;
      note?: string;
      filter?: Filter;
    }
  /** Кольцевая диаграмма: сколько записей с каждым значением поля `field`. */
  | {
      type: "breakdown";
      table: string;
      title: string;
      field: string;
      /** Подписи значений: { paid: "Оплачен" } */
      labels?: Record<string, string>;
      /** Цвета значений. Значение без цвета, стоящее первым в `order`, — синее. */
      tones?: Record<string, ChartTone>;
      /** Порядок значений в легенде. */
      order?: string[];
      totalLabel?: string;
      filter?: Filter;
    }
  /** Предупреждение, если есть записи по условию: «Заканчиваются товары: 2». */
  | {
      type: "alert";
      table: string;
      title: string;
      filter: Filter;
      /** Поле с названием записи, например name. */
      show: string;
      /** Поле в скобках после названия, например stock. */
      detail?: string;
      detailUnit?: string;
      text?: string;
    }
  /** Последние записи раздела. */
  | {
      type: "latest";
      table: string;
      title: string;
      /** Поле, по которому «последние», обычно дата. */
      sort: string;
      fields?: string[];
      limit?: number;
    };

export interface AdminConfig {
  /** Название в шапке, на странице входа и в подвале. */
  brand?: { mark: string; name: string };
  /** Подпись в шапке рядом с названием. */
  title?: string;
  /** Разделы админки: ключ — имя ресурса в dataProvider. Порядок ключей = порядок в меню. */
  resources: Record<string, ResourceConfig>;
  /** Виджеты главной страницы. Без них на главной — карточки разделов. */
  dashboard?: DashboardWidget[];
  /** Только просмотр для всех разделов. */
  readOnly?: boolean;
  /** Сколько записей брать для подсчёта виджетов. По умолчанию 1000. */
  statsLimit?: number;
}

/** Помощник для типов: `export const config = defineConfig({ … })`. */
export const defineConfig = (config: AdminConfig) => config;

export const DEFAULT_BRAND = { mark: "S", name: "SLOYKA" };

const ConfigContext = createContext<AdminConfig>({ resources: {} });
export const ConfigProvider = ConfigContext.Provider;
export const useAdminConfig = () => useContext(ConfigContext);
