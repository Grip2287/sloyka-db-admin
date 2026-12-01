// src/meta.ts — структура базы, которую присылает сервер (GET /meta).
// По ней админка строит меню, таблицы и формы.
import { API_URL } from "./config";
import { getToken } from "./authProvider";
import { adminConfig } from "./admin.config";

export type FieldType =
  | "string"
  | "text"
  | "integer"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "uuid"
  | "enum"
  | "json"
  | "other";

export interface FieldMeta {
  name: string;
  type: FieldType;
  required: boolean;
  nullable: boolean;
  readOnly: boolean;
  maxLength: number | null;
  choices: string[] | null;
  reference: string | null; // таблица, на которую ссылается поле
}

export interface ResourceMeta {
  name: string;
  primaryKey: string;
  fields: FieldMeta[];
}

export interface Meta {
  readOnly: boolean;
  resources: ResourceMeta[];
  skipped: Record<string, string>;
}

let cache: Meta | null = null;

export class MetaError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export const loadMeta = async (): Promise<Meta> => {
  if (cache) return cache;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/meta`, {
      headers: { Authorization: `Bearer ${getToken() ?? ""}` },
    });
  } catch {
    throw new MetaError(`Сервер ${API_URL} недоступен. Запущен ли он?`);
  }
  if (!res.ok)
    throw new MetaError(`Сервер ответил ${res.status} на /meta`, res.status);
  cache = (await res.json()) as Meta;
  return cache;
};

// Ошибка загрузки структуры — её показывает страница «Обзор»
let lastError: string | null = null;
export const getMetaError = () => lastError;
export const setMetaError = (message: string | null) => {
  lastError = message;
};

export const resetMeta = () => {
  cache = null;
  lastError = null;
};

export const getMeta = () => cache;

export const getResourceMeta = (name: string): ResourceMeta | undefined =>
  cache?.resources.find((r) => r.name === name);

// ---------- Подписи ----------

const humanize = (name: string) => {
  const s = name.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const tableLabel = (name: string) =>
  adminConfig.tables?.[name]?.label ?? humanize(name);

export const fieldLabel = (table: string, field: string) =>
  adminConfig.tables?.[table]?.fields?.[field] ??
  (field === "id" ? "ID" : humanize(field));

// Как назвать одну запись: из настроек, иначе первое «говорящее» поле, иначе «#id».
const NAME_FIELDS = [
  "name",
  "title",
  "full_name",
  "fullname",
  "username",
  "email",
  "label",
  "code",
];

export const representation = (
  r: ResourceMeta,
): string | ((rec: Record<string, unknown>) => string) => {
  const cfg = adminConfig.tables?.[r.name]?.recordRepresentation;
  if (cfg) return cfg;
  const names = r.fields.map((f) => f.name);
  const hit =
    NAME_FIELDS.find((n) => names.includes(n)) ??
    r.fields.find((f) => f.type === "string" && f.name !== r.primaryKey)?.name;
  return hit ?? ((rec) => `#${String(rec.id)}`);
};
