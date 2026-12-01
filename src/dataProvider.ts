// src/dataProvider.ts — «переводчик» между админкой и данными.
// Сервер: ra-data-simple-rest (протокол описан в docs/DATABASE.md).
// Демо: ra-data-fakerest, данные из src/data.ts в памяти браузера.
import { fetchUtils, type DataProvider } from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";
import simpleRestProvider from "ra-data-simple-rest";
import { API_URL } from "./config";
import { getToken } from "./authProvider";
import { data } from "./data";

// Каждый запрос к серверу несёт токен входа.
const httpClient = (url: string, options: fetchUtils.Options = {}) => {
  const headers = new Headers(
    options.headers ?? { Accept: "application/json" },
  );
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetchUtils.fetchJson(url, { ...options, headers });
};

export const dataProvider: DataProvider = API_URL
  ? simpleRestProvider(API_URL, httpClient)
  : fakeRestDataProvider(data, import.meta.env.MODE !== "test", 300);
