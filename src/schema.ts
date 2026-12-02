// src/schema.ts — описание полей раздела: из настроек, остальное угадывается по записям.
import { useGetList } from "ra-core";
import { useAdminConfig, type FieldConfig, type FieldType } from "./config";

export interface FieldMeta {
  name: string;
  type: FieldType;
  required: boolean;
  readOnly: boolean;
  maxLength: number | null;
  choices: string[] | null;
  reference: string | null;
}

export interface ResourceMeta {
  name: string;
  fields: FieldMeta[];
  readOnly: boolean;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

/** Тип поля по значениям из нескольких записей. */
export const guessType = (values: unknown[]): FieldType => {
  const vs = values.filter((v) => v !== null && v !== undefined && v !== "");
  if (vs.length === 0) return "string";
  if (vs.every((v) => typeof v === "boolean")) return "boolean";
  if (vs.every((v) => typeof v === "number"))
    return vs.every((v) => Number.isInteger(v)) ? "integer" : "number";
  if (vs.every((v) => typeof v === "object")) return "json";
  const ss = vs.map(String);
  if (ss.every((s) => DATE.test(s))) return "date";
  if (ss.every((s) => DATETIME.test(s))) return "datetime";
  if (ss.every((s) => TIME.test(s))) return "time";
  if (ss.some((s) => s.length > 120 || s.includes("\n"))) return "text";
  return "string";
};

/** customer_id → customers, category_id → categories (если такой раздел есть). */
const guessReference = (field: string, known: string[]): string | null => {
  const m = field.match(/^(.+)_id$/);
  if (!m) return null;
  const base = m[1];
  const candidates = [
    base,
    `${base}s`,
    `${base}es`,
    `${base.replace(/y$/, "ies")}`,
  ];
  return candidates.find((c) => known.includes(c)) ?? null;
};

export const buildSchema = (
  name: string,
  records: Record<string, unknown>[],
  configFields: Record<string, string | FieldConfig> = {},
  known: string[],
  readOnly: boolean,
): ResourceMeta => {
  const names = [...Object.keys(configFields)];
  if (!names.includes("id")) names.unshift("id");
  for (const r of records)
    for (const k of Object.keys(r)) if (!names.includes(k)) names.push(k);

  const fields = names.map((f): FieldMeta => {
    const raw = configFields[f];
    const cfg: FieldConfig =
      typeof raw === "string" ? { label: raw } : (raw ?? {});
    return {
      name: f,
      type:
        cfg.type ??
        (cfg.choices ? "enum" : guessType(records.map((r) => r[f]))),
      required: cfg.required ?? false,
      readOnly: cfg.readOnly ?? false,
      maxLength: cfg.maxLength ?? null,
      choices: cfg.choices ?? null,
      reference: cfg.reference ?? guessReference(f, known),
    };
  });
  return { name, fields, readOnly };
};

/** Поля раздела. Берёт первые записи и смешивает с настройками. */
export const useResourceSchema = (name: string) => {
  const config = useAdminConfig();
  const res = config.resources[name];
  const { data, isPending, error } = useGetList(
    name,
    {
      pagination: { page: 1, perPage: 25 },
      sort: { field: "id", order: "DESC" },
    },
    { enabled: !!res, staleTime: 5 * 60_000 },
  );
  if (!res) return { schema: undefined, isPending: false, error: null };
  return {
    schema: isPending
      ? undefined
      : buildSchema(
          name,
          (data ?? []) as Record<string, unknown>[],
          res.fields,
          Object.keys(config.resources),
          Boolean(config.readOnly || res.readOnly),
        ),
    isPending,
    error,
  };
};

// ---------- Подписи ----------

const humanize = (name: string) => {
  const s = name.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const useLabels = () => {
  const config = useAdminConfig();
  const tableLabel = (table: string) =>
    config.resources[table]?.label ?? humanize(table);
  const fieldLabel = (table: string, field: string) => {
    const raw = config.resources[table]?.fields?.[field];
    const label = typeof raw === "string" ? raw : raw?.label;
    return label ?? (field === "id" ? "ID" : humanize(field));
  };
  return { tableLabel, fieldLabel };
};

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
  fields: Record<string, string | FieldConfig> | undefined,
  configured?: string | ((rec: Record<string, unknown>) => string),
): string | ((rec: Record<string, unknown>) => string) => {
  if (configured) return configured;
  const names = Object.keys(fields ?? {});
  const hit = NAME_FIELDS.find((n) => names.includes(n));
  if (hit) return hit;
  return (rec) => {
    const key = NAME_FIELDS.find((n) => rec[n] != null && rec[n] !== "");
    return key ? String(rec[key]) : `#${String(rec.id)}`;
  };
};
