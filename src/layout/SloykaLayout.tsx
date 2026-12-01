import type { ReactNode } from "react";
import {
  Shell,
  Topbar,
  Nav,
  Button,
  ThemeToggle,
  Footer,
  type IconName,
} from "sloyka";
import { useResourceDefinitions, useLogout, useGetIdentity } from "ra-core";
import { useLocation } from "react-router-dom";
import { adminConfig } from "../admin.config";
import { resetMeta } from "../meta";
import { RouterLink, NotificationBridge } from "../ui/shared";

export const SloykaLayout = ({ children }: { children: ReactNode }) => {
  const resources = useResourceDefinitions();
  const logout = useLogout();
  const { data: me } = useGetIdentity();
  const { pathname } = useLocation();
  const current = "/" + (pathname.split("/")[1] ?? "");
  const { brand } = adminConfig;

  const signOut = () => {
    resetMeta(); // следующий вход заново прочитает структуру базы
    logout();
  };

  const topbar = (
    <Topbar brand={brand} title="Панель администрирования">
      <ThemeToggle />
      <Button size="sm" icon="user" hideLabelOnPhone>
        {me?.fullName ?? "Профиль"}
      </Button>
      <Button
        size="sm"
        iconOnly
        icon="power"
        variant="danger"
        aria-label="Выйти"
        onClick={signOut}
      />
    </Topbar>
  );

  const nav = (
    <Nav current={current}>
      <Nav.Item href="/" icon="grid" linkAs={RouterLink}>
        Обзор
      </Nav.Item>
      {Object.values(resources)
        .filter((r) => r.hasList && !r.options?.hidden)
        .map((r) => (
          <Nav.Item
            key={r.name}
            href={`/${r.name}`}
            icon={(r.options?.slIcon ?? "grid") as IconName}
            linkAs={RouterLink}
          >
            {r.options?.label ?? r.name}
          </Nav.Item>
        ))}
    </Nav>
  );

  // Подвал: прижат к низу окна, стоит под рабочей областью справа от меню.
  const footer = (
    <Footer
      text={`© ${new Date().getFullYear()} ${brand.name} · Панель администрирования`}
      links={[
        {
          label: "Руководство Sloyka",
          href: "https://github.com/Grip2287/sloyka-ui/blob/main/docs/GUIDE.md",
        },
      ]}
    />
  );

  return (
    <Shell topbar={topbar} nav={nav} footer={footer}>
      <NotificationBridge />
      {children}
    </Shell>
  );
};
