// playground/src/main.tsx — «готовый проект пользователя»: свой сайт со своими страницами,
// а админка добавлена одним маршрутом /admin/*.
import "sloyka/styles.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { SloykaAdmin } from "sloyka-admin";
import { authProvider, config, dataProvider } from "./admin";

const Home = () => (
  <main style={{ fontFamily: "system-ui", padding: 32 }}>
    <h1>Мой магазин</h1>
    <p>Это обычная страница проекта. Админка подключена отдельным маршрутом.</p>
    <Link to="/admin">Открыть админку →</Link>
  </main>
);

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/admin/*"
        element={
          <SloykaAdmin
            basename="/admin"
            dataProvider={dataProvider}
            authProvider={authProvider}
            config={config}
          />
        }
      />
    </Routes>
  </BrowserRouter>,
);
