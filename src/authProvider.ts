// src/authProvider.ts — вход в админку.
// Сервер: логин и пароль проверяет API (/auth/login), в ответ приходит токен.
// Демо: тестовые пользователи из src/users.json. Только для показа, не для работы!
import { HttpError, type AuthProvider } from "ra-core";
import { API_URL } from "./config";
import demo from "./users.json";

const USER_KEY = "user";
const TOKEN_KEY = "token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

const clear = () => {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

const getIdentity: AuthProvider["getIdentity"] = () => {
  const saved = localStorage.getItem(USER_KEY);
  return Promise.resolve(saved ? JSON.parse(saved) : null);
};

// ---------- Вход через сервер ----------
const apiAuthProvider: AuthProvider = {
  login: async ({ username, password }) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new HttpError(body.message ?? "Не удалось войти", res.status, body);
    localStorage.setItem(TOKEN_KEY, body.token);
    localStorage.setItem(USER_KEY, JSON.stringify(body.user));
  },
  logout: async () => {
    const token = getToken();
    clear();
    if (token) {
      // Сервер забывает токен. Если он недоступен, токен всё равно истечёт сам.
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch((e) => console.warn("Выход: сервер недоступен", e));
    }
  },
  checkAuth: () => (getToken() ? Promise.resolve() : Promise.reject()),
  // 401/403 от сервера → токен устарел, отправляем на страницу входа.
  checkError: (error) => {
    if (error?.status === 401 || error?.status === 403) {
      clear();
      return Promise.reject();
    }
    return Promise.resolve();
  },
  getIdentity,
};

// ---------- Демо-вход ----------
const demoAuthProvider: AuthProvider = {
  login: ({ username, password }) => {
    const user = demo.users.find(
      (u) => u.username === username && u.password === password,
    );
    if (!user)
      return Promise.reject(new HttpError("Неверный логин или пароль", 401));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safe } = user;
    localStorage.setItem(USER_KEY, JSON.stringify(safe));
    return Promise.resolve();
  },
  logout: () => {
    clear();
    return Promise.resolve();
  },
  checkAuth: () =>
    localStorage.getItem(USER_KEY) ? Promise.resolve() : Promise.reject(),
  checkError: () => Promise.resolve(),
  getIdentity,
};

export const authProvider: AuthProvider = API_URL
  ? apiAuthProvider
  : demoAuthProvider;
export default authProvider;
