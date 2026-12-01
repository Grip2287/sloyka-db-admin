// src/config.ts — откуда админка берёт данные.
// VITE_API_URL задан (в файле .env) → настоящий сервер с базой.
// Не задан → демо-режим: данные в памяти браузера, сбрасываются при перезагрузке.
export const API_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") || undefined;

export const isDemo = !API_URL;
