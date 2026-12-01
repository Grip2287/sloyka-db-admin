// src/inputs.tsx — поля форм: ra-core (значение, проверка) + Sloyka (внешний вид).
// Каждое поле подключается к форме по `source` — имени поля в записи.
import { DatePicker, Field, Select, Switch, Textarea } from "sloyka";
import {
  useInput,
  useTranslate,
  useGetList,
  useGetRecordRepresentation,
  type Validator,
} from "ra-core";

// ---------- Текст ошибки проверки ----------
// ra-core хранит ошибку в виде "@@react-admin@@{...}" с ключом перевода.
// Русский текст по ключу даёт i18nProvider из src/i18n.ts.
const PREFIX = "@@react-admin@@";

const useErrorText = (error?: string): string | undefined => {
  const translate = useTranslate();
  if (!error) return undefined;

  let message = error;
  let args: Record<string, unknown> = {};
  if (error.startsWith(PREFIX)) {
    const parsed = JSON.parse(error.slice(PREFIX.length));
    if (typeof parsed === "string") message = parsed;
    else {
      message = parsed.message;
      args = parsed.args ?? {};
    }
  }

  return translate(message, { ...args, _: message });
};

// ---------- Общие пропсы ----------
interface BaseProps {
  source: string; // имя поля в записи: "total", "status"…
  label: string; // подпись над полем
  validate?: Validator | Validator[]; // required(), minValue(1)…
  hint?: string; // подсказка под полем
  defaultValue?: unknown; // значение для новой записи
  disabled?: boolean; // только просмотр
}

// ---------- Текст ----------
export const TextInput = ({
  source,
  label,
  validate,
  hint,
  defaultValue,
  disabled,
  type = "text",
  placeholder,
}: BaseProps & {
  type?: "text" | "email" | "tel" | "url";
  placeholder?: string;
}) => {
  const { field, fieldState } = useInput({ source, validate, defaultValue });
  const error = useErrorText(fieldState.error?.message);
  return (
    <Field
      label={label}
      name={field.name}
      type={type}
      placeholder={placeholder}
      value={field.value == null ? "" : String(field.value)}
      onChange={(v) => field.onChange(v)}
      hint={hint}
      error={error}
      disabled={disabled}
    />
  );
};

// ---------- Число ----------
// Sloyka отдаёт строку, а в запись кладём число (или null, если поле пустое).
export const NumberInput = ({
  source,
  label,
  validate,
  hint,
  defaultValue,
  disabled,
}: BaseProps) => {
  const { field, fieldState } = useInput({ source, validate, defaultValue });
  const error = useErrorText(fieldState.error?.message);
  return (
    <Field
      label={label}
      name={field.name}
      type="number"
      inputMode="decimal"
      value={field.value == null ? "" : String(field.value)}
      onChange={(v) => field.onChange(v === "" ? null : Number(v))}
      hint={hint}
      error={error}
      disabled={disabled}
    />
  );
};

// ---------- Многострочный текст ----------
export const TextareaInput = ({
  source,
  label,
  validate,
  hint,
  defaultValue,
  disabled,
}: BaseProps) => {
  const { field, fieldState } = useInput({ source, validate, defaultValue });
  const error = useErrorText(fieldState.error?.message);
  return (
    <Textarea
      label={label}
      name={field.name}
      value={field.value == null ? "" : String(field.value)}
      onChange={(v) => field.onChange(v)}
      hint={hint}
      error={error}
      disabled={disabled}
    />
  );
};

// ---------- Дата ----------
// Календарь Sloyka (DatePicker). Значение — строка 'ГГГГ-ММ-ДД'.
export const DateInput = ({
  source,
  label,
  validate,
  hint,
  defaultValue,
  disabled,
}: BaseProps) => {
  const { field, fieldState } = useInput({ source, validate, defaultValue });
  const error = useErrorText(fieldState.error?.message);
  // У DatePicker нет режима «только просмотр» — показываем дату обычным полем.
  if (disabled)
    return (
      <Field
        label={label}
        name={field.name}
        value={field.value ? String(field.value) : ""}
        disabled
      />
    );
  return (
    <DatePicker
      label={label}
      name={field.name}
      value={field.value ? String(field.value) : null}
      onChange={(v) => field.onChange(typeof v === "string" ? v : v.from)}
      hint={hint}
      error={error}
    />
  );
};

// ---------- Выбор из списка ----------
export interface Choice {
  id: string | number;
  name: string;
}

export const SelectInput = ({
  source,
  label,
  validate,
  hint,
  defaultValue,
  disabled,
  choices,
  emptyLabel = "— не выбрано —",
}: BaseProps & { choices: Choice[]; emptyLabel?: string }) => {
  const { field, fieldState, isRequired } = useInput({
    source,
    validate,
    defaultValue,
  });
  const error = useErrorText(fieldState.error?.message);

  // Sloyka работает со строками, а id в данных бывает числом — переводим туда и обратно.
  // Пустой пункт нужен всегда: без него браузер покажет первый вариант, хотя ничего не выбрано.
  const options = [
    { value: "", label: isRequired ? "— выберите —" : emptyLabel },
    ...choices.map((c) => ({ value: String(c.id), label: c.name })),
  ];
  const toRecordValue = (v: string) =>
    v === "" ? null : (choices.find((c) => String(c.id) === v)?.id ?? v);

  return (
    <Select
      label={label}
      name={field.name}
      options={options}
      value={field.value == null ? "" : String(field.value)}
      onChange={(v) => field.onChange(toRecordValue(v))}
      hint={hint}
      error={error}
      disabled={disabled}
    />
  );
};

// ---------- Выбор связанной записи ----------
// Например, клиент для заказа: варианты загружаются из раздела `reference`,
// подписи берутся из recordRepresentation в App.tsx.
export const ReferenceSelectInput = ({
  reference,
  ...props
}: BaseProps & { reference: string; emptyLabel?: string }) => {
  const { data = [], isPending } = useGetList(reference, {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "id", order: "ASC" },
  });
  const represent = useGetRecordRepresentation(reference);
  const choices = data.map((r) => ({ id: r.id, name: String(represent(r)) }));

  return (
    <SelectInput
      {...props}
      choices={choices}
      emptyLabel={isPending ? "Загрузка…" : props.emptyLabel}
    />
  );
};

// ---------- Переключатель да/нет ----------
export const SwitchInput = ({
  source,
  label,
  defaultValue,
  disabled,
}: Omit<BaseProps, "validate" | "hint">) => {
  const { field } = useInput({ source, defaultValue });
  return (
    <Switch
      checked={Boolean(field.value)}
      disabled={disabled}
      onChange={(checked) => field.onChange(checked)}
    >
      {label}
    </Switch>
  );
};
