import { useState } from "react";
import { Login } from "sloyka";
import { useLogin } from "ra-core";
import { adminConfig } from "../admin.config";
export const SloykaLogin = () => {
  const login = useLogin();
  const [error, setError] = useState<string>();
  const handleSubmit = ({
    username,
    password,
  }: {
    username: string;
    password: string;
  }) => {
    setError(undefined);
    // Текст ошибки от сервера: «Неверный логин или пароль», «Слишком много попыток…»
    login({ username, password }).catch((e) =>
      setError(e?.message || "Не удалось войти"),
    );
  };
  return (
    <Login brand={adminConfig.brand} error={error} onSubmit={handleSubmit} />
  );
};
