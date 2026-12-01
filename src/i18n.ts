// src/i18n.ts — русские тексты ядра ra-core: проверки форм, уведомления, ошибки.
// Словарь вложенный: ключ "ra.validation.required" = ru.ra.validation.required.
import { substituteTokens, type I18nProvider } from "ra-core";

type Messages = { [key: string]: string | Messages };

const ru: Messages = {
  ra: {
    validation: {
      required: "Обязательное поле",
      minLength: "Не короче %{min} символов",
      maxLength: "Не длиннее %{max} символов",
      minValue: "Не меньше %{min}",
      maxValue: "Не больше %{max}",
      number: "Нужно число",
      email: "Неверный email",
      regex: "Неверный формат",
    },
    notification: {
      updated: "Сохранено",
      created: "Создано",
      deleted: "Удалено",
      item_doesnt_exist: "Запись не найдена",
      http_error: "Ошибка связи с сервером",
      data_provider_error: "Ошибка данных",
      logged_out: "Сессия закончилась, войдите снова",
      not_authorized: "Нет доступа",
      canceled: "Действие отменено",
    },
    message: {
      invalid_form: "Форма заполнена с ошибками, проверьте поля",
      not_found: "Страница не найдена",
      error: "Произошла ошибка",
    },
    page: {
      error: "Что-то пошло не так",
    },
    auth: {
      sign_in_error: "Не удалось войти",
    },
  },
};

// Достаёт текст по ключу с точками: "ra.validation.required" → ru.ra.validation.required.
const lookup = (messages: Messages, key: string): string | undefined => {
  let node: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object") return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
};

export const i18nProvider: I18nProvider = {
  translate: (key, options = {}) => {
    const template = lookup(ru, key) ?? options._ ?? key;
    return substituteTokens(template, options);
  },
  changeLocale: () => Promise.resolve(),
  getLocale: () => "ru",
  getLocales: () => [{ locale: "ru", name: "Русский" }],
};
