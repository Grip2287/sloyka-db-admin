// Тестовые данные для демо: генерируются при каждой загрузке страницы.
const lastNames = [
  "Иванов",
  "Петров",
  "Смирнов",
  "Кузнецов",
  "Попов",
  "Соколов",
  "Лебедев",
  "Новиков",
  "Морозов",
  "Волков",
];
const cities = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Екатеринбург",
  "Новосибирск",
  "Сочи",
];
const productNames = [
  ["Кружка керамическая", "Посуда", 590],
  ["Чайник стеклянный", "Посуда", 1890],
  ["Плед шерстяной", "Текстиль", 3490],
  ["Подушка декоративная", "Текстиль", 1290],
  ["Лампа настольная", "Свет", 2790],
  ["Гирлянда LED", "Свет", 990],
  ["Свеча ароматическая", "Декор", 750],
  ["Ваза бетонная", "Декор", 2190],
  ["Рамка для фото", "Декор", 450],
  ["Набор полотенец", "Текстиль", 2490],
  ["Тарелка обеденная", "Посуда", 690],
  ["Торшер напольный", "Свет", 6990],
] as const;
const statuses = ["new", "paid", "shipped", "delivered", "cancelled"];

let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];

const customers = Array.from({ length: 30 }, (_, id) => {
  const female = rand() > 0.5;
  const first = female
    ? pick(["Анна", "Мария", "Елена", "Ольга", "Наталья"])
    : pick(["Иван", "Дмитрий", "Сергей", "Алексей", "Павел"]);
  const last = pick(lastNames) + (female ? "а" : "");
  return {
    id: id + 1,
    first_name: first,
    last_name: last,
    email: `user${id + 1}@example.com`,
    city: pick(cities),
    vip: rand() > 0.8,
    registered_at: new Date(
      2025,
      Math.floor(rand() * 12),
      1 + Math.floor(rand() * 27),
    )
      .toISOString()
      .slice(0, 10),
  };
});

const products = productNames.map(([name, category, price], i) => ({
  id: i + 1,
  name,
  category,
  price,
  stock: Math.floor(rand() * 80),
}));

const orders = Array.from({ length: 80 }, (_, i) => {
  const product = pick(products);
  const quantity = 1 + Math.floor(rand() * 4);
  return {
    id: 1000 + i,
    customer_id: pick(customers).id,
    product_id: product.id,
    quantity,
    total: product.price * quantity,
    status: pick(statuses),
    date: new Date(2026, Math.floor(rand() * 11), 1 + Math.floor(rand() * 27))
      .toISOString()
      .slice(0, 10),
  };
});

export const data = { customers, products, orders };
