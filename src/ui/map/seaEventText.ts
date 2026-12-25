import { GOODS } from "../../data/goods.ts";
import { RATIONS_PER_BARREL } from "../../data/supplies.ts";
import type { Spoils } from "../../engine/battle.ts";
import type { SeaEvent } from "../../engine/events.ts";
import { formatAmount, formatDays, formatDucats } from "../format.ts";

/** What an event is called, how it went, and what it did, in the player's words. */
type Description = { title: string; story: string; outcome: string[] };

export const describeSeaEvent = (event: SeaEvent): Description => {
  switch (event.kind) {
    case "storm":
      if (event.helm) return stormSteered(event, event.helm);
      return {
        title: "Шторм",
        story:
          "Небо почорніло, хвилі заливають палубу. Команда до ранку б’ється за корабель.",
        outcome: [
          `Корпус −${formatAmount(event.hullLost)}`,
          ...washedAway(event),
          "Завтра корабель пройде вдвічі менше",
        ],
      };
    case "wreck":
      return {
        title: "Уламки",
        story: event.spoils.goods?.length
          ? "Серед уламків гойдаються бочки й тюки. Матроси виловлюють, що можуть."
          : "Серед уламків чийогось корабля гойдається скриня. Матроси витягають її на борт.",
        outcome: salvageOutcome(event.spoils),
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

type Storm = Extract<SeaEvent, { kind: "storm" }>;

const washedAway = (event: Storm): string[] => [
  ...(event.washedOverboard
    ? [
        `Хвиля змила: ${GOODS[event.washedOverboard.goodId].name}, ${formatAmount(event.washedOverboard.quantity)} од.`,
      ]
    : []),
  ...(event.sailorsLost
    ? [`Хвилями змило за борт: ${formatAmount(event.sailorsLost)} матр.`]
    : []),
];

/** A storm the captain steered through: how many waves struck and what they took. */
const stormSteered = (
  event: Storm,
  { waves, struck }: NonNullable<Storm["helm"]>,
): Description => ({
  title: struck === 0 ? "Шторм позаду, корабель цілий!" : "Шторм позаду",
  story:
    struck === 0
      ? "Жодна хвиля не дістала корабель. Матроси витискають сорочки й сміються."
      : "Вітер ущухає. Команда рахує, що забрало море.",
  outcome: [
    ...(struck > 0 ? [`Пропущено хвиль: ${struck} з ${waves}`] : []),
    ...(event.hullLost > 0 ? [`Корпус −${formatAmount(event.hullLost)}`] : []),
    ...washedAway(event),
    ...(struck === 0 ? ["Втрат немає"] : []),
    "Завтра корабель пройде вдвічі менше",
  ],
});

/** What the wreckage gave: ducats, goods, stores, and what the hold had no room for. */
const salvageOutcome = (spoils: Spoils): string[] => {
  const lines = [
    ...(spoils.gold > 0 ? [`У скрині ${formatDucats(spoils.gold)}`] : []),
    ...(spoils.goods ?? []).map(
      ({ goodId, quantity }) => `У трюм: ${GOODS[goodId].name}, ${formatAmount(quantity)} од.`,
    ),
    ...(spoils.provisions
      ? [`Провізія: ${formatAmount(Math.max(1, Math.floor(spoils.provisions / RATIONS_PER_BARREL)))} боч.`]
      : []),
    ...(spoils.medicine ? [`Скрині ліків: ${formatAmount(spoils.medicine)}`] : []),
    ...(spoils.charges ? [`Заряди: ${formatAmount(spoils.charges)}`] : []),
    ...(spoils.leftBehind ? [`Не влізло в трюм: ${formatAmount(spoils.leftBehind)} од.`] : []),
  ];
  return lines.length > 0 ? lines : ["Нічого, що влізло б на борт"];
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
    ...(event.surgeon ? ["Лікар доглядає хворих: помирає вдвічі менше, решта встане раніше"] : []),
    ...(died > 0 ? [`Померли: ${formatAmount(died)} матр.`] : []),
    ...(up > 0 && event.days
      ? [
          `Решта стане до роботи за ${formatDays(event.days)} або одразу в порту`,
        ]
      : []),
  ];
};
