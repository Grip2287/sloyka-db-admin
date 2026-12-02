// src/ui/shared.tsx — общие части экранов: ссылки, уведомления, постраничный вывод,
// поиск, форматирование и справочники статусов.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Pagination, Empty, useToast } from "sloyka";
import {
  useBasename,
  useListContext,
  useNotificationContext,
  useTakeUndoableMutation,
  useTranslate,
} from "ra-core";

// ---------- Ссылка для Sloyka через react-router ----------
// Sloyka передаёт ссылке `href`, а react-router ждёт `to`.
// href внутри админки — от её корня: "/orders" → "/admin/orders", если админка открыта на /admin.
export const RouterLink = ({
  href,
  children,
  ...rest
}: {
  href: string;
  children?: ReactNode;
}) => {
  const basename = useBasename();
  const to = href.startsWith("/") ? `${basename}${href}` : href;
  return (
    <Link to={to} {...rest}>
      {children}
    </Link>
  );
};

// ---------- Уведомления ядра → тосты Sloyka ----------
// ra-core кладёт уведомления в очередь (сохранение, удаление, ошибки сервера).
// Этот компонент достаёт их по одному и показывает через useToast().
export const NotificationBridge = () => {
  const { notifications, takeNotification } = useNotificationContext();
  const takeMutation = useTakeUndoableMutation();
  const translate = useTranslate();
  const toast = useToast();

  useEffect(() => {
    if (notifications.length === 0) return;
    const n = takeNotification();
    if (!n) return;

    // Отложенные («отменяемые») изменения применяем сразу: кнопки «Отменить» тут нет.
    if (n.notificationOptions?.undoable) takeMutation()?.({ isUndo: false });

    const text =
      typeof n.message === "string"
        ? translate(n.message, n.notificationOptions?.messageArgs)
        : "Готово";
    // Ошибки формы — предупреждение (само скроется), остальные ошибки — crit (висит, пока не закроют).
    const type = n.message === "ra.message.invalid_form" ? "warning" : n.type;
    const show = {
      success: toast.ok,
      info: toast.info,
      warning: toast.warn,
      error: toast.crit,
    }[type];
    show(text);
  }, [notifications, takeNotification, takeMutation, translate, toast]);

  return null;
};

// ---------- Постраничный вывод под таблицей ----------
export const ListPagination = () => {
  const { page, perPage, total, setPage, setPerPage } = useListContext();
  if (!total) return null;
  return (
    <Pagination
      page={page}
      pages={Math.max(1, Math.ceil(total / perPage))}
      total={total}
      pageSize={perPage}
      pageSizes={[10, 20, 50]}
      onChange={setPage}
      onPageSizeChange={setPerPage}
    />
  );
};

// ---------- Поиск с задержкой ----------
// Запрос уходит через 400 мс после последней буквы, а не на каждую клавишу.
export const useSearchFilter = (field = "q") => {
  const { filterValues, setFilters } = useListContext();
  const [value, setValue] = useState<string>(filterValues[field] ?? "");

  useEffect(() => {
    const id = setTimeout(() => {
      if ((filterValues[field] ?? "") === value) return;
      setFilters(
        { ...filterValues, [field]: value || undefined },
        undefined,
        false,
      );
    }, 400);
    return () => clearTimeout(id);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  return [value, setValue] as const;
};

// ---------- Фильтр одним значением (для Select) ----------
export const useSelectFilter = (field: string) => {
  const { filterValues, setFilters } = useListContext();
  const value = filterValues[field] == null ? "" : String(filterValues[field]);
  const onChange = (v: string) =>
    setFilters(
      { ...filterValues, [field]: v === "" ? undefined : v },
      undefined,
      false,
    );
  return [value, onChange] as const;
};

// ---------- Сортировка (для Select) ----------
// Значение вида "date:DESC".
export const useSortSelect = () => {
  const { sort, setSort } = useListContext();
  const value = `${sort.field}:${sort.order}`;
  const onChange = (v: string) => {
    const [field, order] = v.split(":");
    setSort({ field, order: order as "ASC" | "DESC" });
  };
  return [value, onChange] as const;
};

// ---------- Пустой список ----------
export const NothingFound = () => (
  <Empty
    icon="search"
    title="Ничего не найдено"
    text="Измените поиск или фильтры"
  />
);
