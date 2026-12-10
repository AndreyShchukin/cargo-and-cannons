# scripts

Симуляції та утиліти для балансу економіки.

- `build-sea-grid.ts` будує `src/data/seaGrid.ts`: сітку відкритої води (0,1°) з намальованого узбережжя, для пошуку шляху морем. Вузькі протоки прорізано вручну в `src/data/seaChannels.ts`. Запуск: `node scripts/build-sea-grid.ts`.
- `build-music.ts` записує фонову музику в `public/music/*.mp3` (моно, 48 кбіт/с) і дзвін монет у `public/sfx/` (coins-few, coins-many). Мелодії та гармонії в `scripts/music/tunes.ts`: Greensleeves (бл. 1580) і старовинні баси (фолія, романеска, пассамеццо). Вони вільні від авторських прав, а теми й варіації над басами написано для гри. Звук робить власний синтезатор у `scripts/music/synth.ts` (лютня, блокфлейта, віола, табор), тож жодних чужих записів і ліцензій. Потрібен ffmpeg. Запуск: `node scripts/build-music.ts` або `node scripts/build-music.ts folia` для одного треку.
