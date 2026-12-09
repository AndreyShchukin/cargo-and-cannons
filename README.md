# Cargo & Cannons

Економічна стратегія про морську торгівлю XVI–XVII століть. Зараз це браузерний прототип.
Повний план і дизайн гри: [docs/PROJECT.md](docs/PROJECT.md).

## Стек

React 19, TypeScript (strict), Vite, Tailwind CSS v4, Vitest, oxlint.

## Команди

```bash
npm install
npm run dev        # dev-сервер
npm test           # тести рушія
npm run typecheck  # перевірка типів
npm run lint       # лінтер
npm run build      # продакшн-збірка
```

## Структура

```
docs/      документація
scripts/   симуляції та утиліти для балансу
src/
  engine/  ігрова логіка (чисті функції, без React)
  data/    порти, товари, кораблі, події
  ui/      React-компоненти й екрани
  state/   стан гри, збереження/завантаження
tests/     тести рушія
```
