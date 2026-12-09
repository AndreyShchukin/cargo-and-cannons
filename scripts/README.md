# scripts

Симуляції та утиліти для балансу економіки.

- `build-sea-grid.ts` будує `src/data/seaGrid.ts`: сітку відкритої води (0,1°) з намальованого узбережжя, для пошуку шляху морем. Вузькі протоки прорізано вручну в `src/data/seaChannels.ts`. Запуск: `node scripts/build-sea-grid.ts`.
