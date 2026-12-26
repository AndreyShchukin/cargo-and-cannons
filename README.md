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

## Застосунок для iOS та Android

Та сама гра в оболонці [Capacitor](https://capacitorjs.com) 9. Потрібні Node 24, Xcode 27 (iOS),
Android Studio 2026.1.4 (Android) або новіші.

```bash
npm run app:ios      # зібрати гру й відкрити проєкт у Xcode
npm run app:android  # зібрати гру й відкрити проєкт в Android Studio
```

Далі вибрати телефон або емулятор і натиснути Run. Після кожної зміни гри запускати команду
знову: файли гри копіюються в `ios/` та `android/` під час збірки й у git не потрапляють.
Іконка й заставка тимчасові, їхні вихідні малюнки лежать у `resources/`.

## Структура

```
android/   проєкт застосунку для Android
docs/      документація
ios/       проєкт застосунку для iOS
resources/ іконка й заставка застосунку
scripts/   симуляції та утиліти для балансу
src/
  engine/  ігрова логіка (чисті функції, без React)
  data/    порти, товари, кораблі, події
  ui/      React-компоненти й екрани
  state/   стан гри, збереження/завантаження
tests/     тести рушія
```
