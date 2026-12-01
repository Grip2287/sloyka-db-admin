/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адрес API, например http://localhost:8000. Пусто — демо-режим. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
