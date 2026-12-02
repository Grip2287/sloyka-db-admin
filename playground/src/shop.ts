// playground/src/shop.ts — справочники и форматирование демо-магазина.

// ---------- Форматирование ----------
export const money = (n: number | null | undefined) =>
  n == null ? "—" : `${Number(n).toLocaleString("ru-RU")} ₽`;

export const date = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleDateString("ru-RU") : "—";

// ---------- Справочники ----------
export type Tone = "ok" | "warn" | "crit" | "off" | "hollow";

export const ORDER_STATUSES: { id: string; name: string; tone: Tone }[] = [
  { id: "new", name: "Новый", tone: "hollow" },
  { id: "paid", name: "Оплачен", tone: "ok" },
  { id: "shipped", name: "Отправлен", tone: "warn" },
  { id: "delivered", name: "Доставлен", tone: "ok" },
  { id: "cancelled", name: "Отменён", tone: "crit" },
];
export const orderStatus = (id: string) =>
  ORDER_STATUSES.find((s) => s.id === id) ?? {
    id,
    name: id,
    tone: "off" as Tone,
  };

export const CITIES = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Екатеринбург",
  "Новосибирск",
  "Сочи",
].map((c) => ({ id: c, name: c }));

export const CATEGORIES = ["Посуда", "Текстиль", "Свет", "Декор"].map((c) => ({
  id: c,
  name: c,
}));

// Варианты для Select: пункт «все» + справочник.
export const filterOptions = (
  all: string,
  items: { id: string; name: string }[],
) => [
  { value: "", label: all },
  ...items.map((i) => ({ value: i.id, label: i.name })),
];
