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
import {
  useAuthProvider,
  useBasename,
  useGetIdentity,
  useLocation,
  useLogout,
  useResourceDefinitions,
} from "ra-core";
import { DEFAULT_BRAND, useAdminConfig } from "../config";
import { RouterLink, NotificationBridge } from "../ui/shared";

export const SloykaLayout = ({ children }: { children: ReactNode }) => {
  const resources = useResourceDefinitions();
  const logout = useLogout();
  const { data: me } = useGetIdentity();
  const authProvider = useAuthProvider();
  const basename = useBasename();
  const { pathname } = useLocation();
  // Путь внутри админки: "/admin/orders/5" → "/orders"
  const inner = pathname.slice(basename.length);
  const current = "/" + (inner.split("/")[1] ?? "");
  const config = useAdminConfig();
  const brand = config.brand ?? DEFAULT_BRAND;
  const title = config.title ?? "Панель администрирования";

  const topbar = (
    <Topbar brand={brand} title={title}>
      <ThemeToggle />
      {authProvider && (
        <>
          <Button size="sm" icon="user" hideLabelOnPhone>
            {me?.fullName ?? "Профиль"}
          </Button>
          <Button
            size="sm"
            iconOnly
            icon="power"
            variant="danger"
            aria-label="Выйти"
            onClick={() => logout()}
          />
        </>
      )}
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
      text={`© ${new Date().getFullYear()} ${brand.name} · ${title}`}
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
