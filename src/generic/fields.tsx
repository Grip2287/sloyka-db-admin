// src/generic/fields.tsx — как показать значение поля и какое поле формы для него взять.
// Тип поля приходит с сервера (/meta): string, integer, date, boolean, ссылка на таблицу…
import {
  required as requiredV,
  maxLength,
  type Validator,
  useGetManyAggregate,
  useGetRecordRepresentation,
} from "ra-core";
import { Tag, Text } from "sloyka";
import type { FieldMeta, ResourceMeta } from "../meta";
import { fieldLabel } from "../meta";
import {
  TextInput,
  NumberInput,
  TextareaInput,
  DateInput,
  SelectInput,
  SwitchInput,
  ReferenceSelectInput,
} from "../inputs";

// ---------- Показ значения в таблице ----------

const dateFmt = (v: string) => new Date(v).toLocaleDateString("ru-RU");
const dateTimeFmt = (v: string) =>
  new Date(v).toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });

const ReferenceValue = ({
  reference,
  id,
}: {
  reference: string;
  id: string | number;
}) => {
  // Запросы со всех строк собираются в один (getMany) — таблица не делает 20 запросов.
  const { data } = useGetManyAggregate(reference, { ids: [id] });
  const represent = useGetRecordRepresentation(reference);
  const rec = data?.[0];
  return <>{rec ? String(represent(rec)) : `#${id}`}</>;
};

export const FieldValue = ({
  field,
  value,
}: {
  field: FieldMeta;
  value: unknown;
}) => {
  if (value === null || value === undefined || value === "")
    return (
      <Text inline tone="muted">
        —
      </Text>
    );
  if (field.reference)
    return (
      <ReferenceValue
        reference={field.reference}
        id={value as string | number}
      />
    );
  switch (field.type) {
    case "boolean":
      return value ? <Tag tone="ok">Да</Tag> : <Tag>Нет</Tag>;
    case "date":
      return <>{dateFmt(String(value))}</>;
    case "datetime":
      return <>{dateTimeFmt(String(value))}</>;
    case "integer":
    case "number":
      return <>{Number(value).toLocaleString("ru-RU")}</>;
    case "enum":
      return <Tag>{String(value)}</Tag>;
    case "json":
    case "other":
      return <>{JSON.stringify(value).slice(0, 80)}</>;
    default: {
      const s = String(value);
      return <>{s.length > 80 ? `${s.slice(0, 80)}…` : s}</>;
    }
  }
};

export const isNumeric = (f: FieldMeta) =>
  (f.type === "integer" || f.type === "number") && !f.reference;

// ---------- Поле формы ----------

const validators = (f: FieldMeta): Validator[] => {
  const v: Validator[] = [];
  if (f.required) v.push(requiredV());
  if (f.maxLength && (f.type === "string" || f.type === "text"))
    v.push(maxLength(f.maxLength));
  return v;
};

export const FieldInput = ({
  resource,
  field,
  mode,
  readOnly,
}: {
  resource: ResourceMeta;
  field: FieldMeta;
  mode: "edit" | "create";
  readOnly: boolean;
}) => {
  const label = fieldLabel(resource.name, field.name);
  const isPk = field.name === resource.primaryKey;
  // Ключ меняется только при создании, и только если его не ставит база
  const disabled = readOnly || field.readOnly || (isPk && mode === "edit");
  const common = {
    source: field.name,
    label,
    validate: disabled ? undefined : validators(field),
    disabled,
  };

  if (field.reference && !disabled)
    return <ReferenceSelectInput {...common} reference={field.reference} />;

  switch (field.type) {
    case "boolean":
      return (
        <SwitchInput source={field.name} label={label} disabled={disabled} />
      );
    case "integer":
    case "number":
      return <NumberInput {...common} />;
    case "text":
      return <TextareaInput {...common} />;
    case "date":
      return <DateInput {...common} />;
    case "datetime":
      return (
        <TextInput
          {...common}
          hint={disabled ? undefined : "ГГГГ-ММ-ДД ЧЧ:ММ"}
        />
      );
    case "time":
      return <TextInput {...common} hint={disabled ? undefined : "ЧЧ:ММ"} />;
    case "enum":
      return (
        <SelectInput
          {...common}
          choices={(field.choices ?? []).map((c) => ({ id: c, name: c }))}
        />
      );
    case "json":
    case "other":
      return <TextInput {...common} disabled />;
    default:
      return (
        <TextInput
          {...common}
          type={field.name.toLowerCase().includes("email") ? "email" : "text"}
        />
      );
  }
};
