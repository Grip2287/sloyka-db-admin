import { useState } from "react";
import { Login } from "sloyka";
import { useLogin } from "ra-core";
import { DEFAULT_BRAND, useAdminConfig } from "../config";
export const SloykaLogin = () => {
  const login = useLogin();
  const { brand = DEFAULT_BRAND } = useAdminConfig();
  const [error, setError] = useState<string>();
  const handleSubmit = ({
    username,
    password,
  }: {
    username: string;
    password: string;
  }) => {
    setError(undefined);
    // Текст ошибки от authProvider: «Неверный логин или пароль», «Слишком много попыток…»
    login({ username, password }).catch((e) =>
      setError(e?.message || "Не удалось войти"),
    );
  };
  return <Login brand={brand} error={error} onSubmit={handleSubmit} />;
};
