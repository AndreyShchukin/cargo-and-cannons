import { GOODS } from "../../data/goods.ts";
import type { SeaEvent } from "../../engine/events.ts";
import { formatAmount, formatDays, formatDucats } from "../format.ts";

/** What an event is called, how it went, and what it did, in the player's words. */
type Description = { title: string; story: string; outcome: string[] };

export const describeSeaEvent = (event: SeaEvent): Description => {
  switch (event.kind) {
    case "storm":
      return {
        title: "Шторм",
        story:
          "Небо почорніло, хвилі заливають палубу. Команда до ранку б’ється за корабель.",
        outcome: [
          `Корпус −${formatAmount(event.hullLost)}`,
          ...(event.washedOverboard
            ? [
                `Хвиля змила: ${GOODS[event.washedOverboard.goodId].name}, ${formatAmount(event.washedOverboard.quantity)} од.`,
              ]
            : []),
          ...(event.sailorsLost
            ? [
                `Хвилями змило за борт: ${formatAmount(event.sailorsLost)} матр.`,
              ]
            : []),
          "Завтра корабель пройде вдвічі менше",
        ],
      };
    case "wreck":
      return "gold" in event
        ? {
            title: "Уламки",
            story:
              "Серед уламків чийогось корабля гойдається скриня. Матроси витягають її на борт.",
            outcome: [`У скрині ${formatDucats(event.gold)}`],
          }
        : {
            title: "Уламки",
            story:
              "На хвилях гойдаються бочки з розбитого корабля. Матроси виловлюють, що можуть.",
            outcome: [
              `У трюм: ${GOODS[event.found.goodId].name}, ${formatAmount(event.found.quantity)} од.`,
            ],
          };
    case "sickness":
      return {
        title: "Хвороба",
        story:
          "Довгий рейс дається взнаки: частина матросів злягла з гарячкою.",
        outcome: sicknessOutcome(event),
      };
    case "fair-wind":
      return {
        title: "Попутний вітер",
        story:
          "Вітер дме в корму, вітрила напнуті. Матроси співають за роботою.",
        outcome: ["Завтра корабель пройде у півтора раза більше"],
      };
  }
};

/** Who fell ill, what the medicine did, who died and how long the rest lie abed. */
const sicknessOutcome = (
  event: Extract<SeaEvent, { kind: "sickness" }>,
): string[] => {
  const died = event.died ?? 0;
  const up = event.sick - died;
  return [
    `Злягли: ${formatAmount(event.sick)} матр.`,
    event.chestsUsed
      ? `Відкрито скринь ліків: ${formatAmount(event.chestsUsed)}, лікують ${formatAmount(event.treated ?? 0)} матр.`
      : "Ліків на борту немає",
    ...(died > 0 ? [`Померли: ${formatAmount(died)} матр.`] : []),
    ...(up > 0 && event.days
      ? [
          `Решта стане до роботи за ${formatDays(event.days)} або одразу в порту`,
        ]
      : []),
  ];
};
