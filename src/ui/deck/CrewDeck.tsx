import { useState, type ReactNode } from 'react'
import { OFFICER_ROLES, OFFICERS, type OfficerRole } from '../../data/crew.ts'
import { PORTS } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { STEWARDS } from '../../data/stewards.ts'
import { sickCount } from '../../engine/crew.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { fleetCaptainWages } from '../fleetCaptainText.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { pastOf, quoted } from '../hiring/talkText.ts'
import { Boatswain, Person, Sailor } from '../people/Person.tsx'
import { Stars } from '../StewardSection.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { DeckRig, Hammock, PayChest } from './DeckArt.tsx'
import {
  boatswainWord,
  captainReport,
  captainsOf,
  captainTitle,
  dutyOf,
  isSameSpot,
  payRollOf,
  reportOf,
  sailorsReport,
  sickReport,
  stewardReport,
  stewardsOf,
  type DeckSpot,
} from './deckTalk.ts'
import './deck.css'

/** The faces are drawn as at the fleet's: by name, with one port for those of no known origin. */
const HOME = 'lisbon'

/** At most this many sailors stand on the quarterdeck; the plate tells how many there are. */
const MOST_SAILORS = 7

type CrewDeckProps = {
  game: GameState
  onDismissOfficer: (role: OfficerRole) => void
  /** Opens the fleet, where the captains take their orders. */
  onOpenFleet: () => void
  /** Whom to show first; the boatswain has his word when nobody is picked. */
  initialSpot?: DeckSpot | undefined
}

/** Everyone in the player's pay: the crew on deck, stewards ashore, captains of the fleet. */
export const CrewDeck = ({ game, onDismissOfficer, onOpenFleet, initialSpot }: CrewDeckProps) => {
  const [picked, setPicked] = useState<DeckSpot | undefined>(initialSpot)
  const { crew } = game
  const { min, max } = SHIP_TYPES[game.ship.type].crew
  const stewards = stewardsOf(game)
  const captains = captainsOf(game)
  const sick = sickCount(crew)
  const pick = (spot: DeckSpot) => ({
    isPicked: isSameSpot(picked, spot),
    onPick: () => setPicked(isSameSpot(picked, spot) ? undefined : spot),
  })
  return (
    <div className="crewdeck">
      <div className="crewdeck-inner">
        <div className="crewdeck-view">
          <div className="crewdeck-ship">
            <DeckRig />
            <div className="deck-tier is-quarter">
              <Post
                label={`Матроси, ${crew.sailors} з ${min}–${max}`}
                plate={
                  <>
                    <b className={crew.sailors < min ? 'is-short' : ''}>{crew.sailors}</b> матросів
                  </>
                }
                className="is-crowd"
                {...pick({ kind: 'sailors' })}
              >
                {Array.from({ length: Math.min(crew.sailors, MOST_SAILORS) }, (_, index) => (
                  <Sailor key={index} portId={HOME} index={index} isSmall className="deck-body" />
                ))}
              </Post>
              {sick > 0 && (
                <Post
                  className="is-sick"
                  label={`Хворі, ${sick}`}
                  plate={
                    <>
                      <b className="is-short">{sick}</b> хворих
                    </>
                  }
                  {...pick({ kind: 'sick' })}
                >
                  <Hammock />
                </Post>
              )}
              <Post
                className="is-pay"
                label="Скриня з платнею"
                plate={
                  <>
                    <b>{formatAmount(payRollOf(game).total)}</b>/день
                  </>
                }
                {...pick({ kind: 'pay' })}
              >
                <PayChest />
              </Post>
            </div>
            <div className="deck-tier">
              {OFFICER_ROLES.map((role) => {
                const officer = crew[role]
                const { title } = OFFICERS[role]
                return (
                  <Post
                    key={role}
                    label={officer ? `${title} ${officer.name}` : `${title}: місце вільне`}
                    plate={title}
                    className={officer ? '' : 'is-vacant'}
                    {...pick({ kind: 'officer', role })}
                  >
                    <Person
                      post={role}
                      name={officer?.name ?? ''}
                      portId={HOME}
                      isSmall
                      className="deck-body"
                    />
                  </Post>
                )
              })}
            </div>
          </div>
          {!game.regatta && (
            <div className="crewdeck-ashore">
              <h4>Управителі на березі</h4>
              {stewards.length > 0 ? (
                <div className="deck-tier is-many">
                  {stewards.map(({ portId, steward }) => (
                    <Post
                      key={portId}
                      label={`Управитель ${steward.name}, ${PORTS[portId].name}`}
                      plate={PORTS[portId].name}
                      {...pick({ kind: 'steward', portId })}
                    >
                      <Person
                        post="steward"
                        name={steward.name}
                        portId={portId}
                        isSmall
                        className="deck-body"
                      />
                    </Post>
                  ))}
                </div>
              ) : (
                <p>Немає. Управителя для складу чи дому наймають у таверні того порту.</p>
              )}
            </div>
          )}
          {captains.length > 0 && (
            <div className="crewdeck-ashore is-sea">
              <h4>Капітани флоту</h4>
              <div className="deck-tier is-many">
                {captains.map(({ convoy, captain }) => (
                  <Post
                    key={convoy.id}
                    label={`Капітан ${captain.name}, «${convoy.name}»`}
                    plate={`«${convoy.name}»`}
                    {...pick({ kind: 'captain', convoyId: convoy.id })}
                  >
                    <Person
                      post="captain"
                      name={captain.name}
                      portId={HOME}
                      isSmall
                      className="deck-body"
                    />
                  </Post>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="crewdeck-talk">
          <Talk
            key={JSON.stringify(picked)}
            game={game}
            spot={picked}
            onDismissOfficer={onDismissOfficer}
            onOpenFleet={onOpenFleet}
          />
        </div>
      </div>
    </div>
  )
}

type PostProps = {
  label: string
  plate: ReactNode
  className?: string
  isPicked: boolean
  onPick: () => void
  children: ReactNode
}

/** One place behind the rail: whoever stands there, and his plate on it. */
const Post = ({ label, plate, className = '', isPicked, onPick, children }: PostProps) => (
  <button
    type="button"
    className={`deck-post ${className}`}
    aria-pressed={isPicked}
    aria-label={label}
    onClick={onPick}
  >
    <span className="deck-stand">{children}</span>
    <span className="deck-plate">{plate}</span>
  </button>
)

type TalkProps = {
  game: GameState
  spot: DeckSpot | undefined
  onDismissOfficer: (role: OfficerRole) => void
  onOpenFleet: () => void
}

/** What the one who was touched has to say. */
const Talk = ({ game, spot, onDismissOfficer, onOpenFleet }: TalkProps) => {
  const { crew } = game
  switch (spot?.kind) {
    case undefined:
      return <Said face={<Boatswain />} name="Боцман" words={boatswainWord(crew)} />
    case 'sailors':
      return (
        <Said face={<Boatswain />} name="Боцман за матросів" words={sailorsReport(game)}>
          <p className="deck-note">Наймають і списують на берег у таверні.</p>
        </Said>
      )
    case 'sick':
      return <Said face={<Boatswain />} name="Боцман" words={sickReport(crew)} />
    case 'pay':
      return <PayTold game={game} />
    case 'officer':
      return (
        <OfficerTalk game={game} role={spot.role} onDismiss={() => onDismissOfficer(spot.role)} />
      )
    case 'steward': {
      const steward = game.estate.stewards?.[spot.portId]
      if (!steward) return null
      return (
        <Said
          face={<Person post="steward" name={steward.name} portId={spot.portId} isSmall />}
          name={steward.name}
          about={
            <>
              {PORTS[spot.portId].name} <Stars skill={steward.skill} /> ·{' '}
              {STEWARDS[steward.skill].wage} на день
            </>
          }
          words={stewardReport({ portId: spot.portId, steward }, game.day)}
        >
          <p className="deck-note">Накази йому дають у Господарстві порту {PORTS[spot.portId].name}.</p>
        </Said>
      )
    }
    case 'captain': {
      const led = captainsOf(game).find(({ convoy }) => convoy.id === spot.convoyId)
      if (!led) return null
      return (
        <Said
          face={<Person post="captain" name={led.captain.name} portId={HOME} isSmall />}
          name={led.captain.name}
          about={`${captainTitle(led)} · ${formatAmount(fleetCaptainWages(led.captain, led.convoy.sailors))} на день з командою`}
          words={captainReport(led)}
        >
          <div className="deck-asks">
            <button type="button" className={INK_BUTTON} onClick={onOpenFleet}>
              До флоту
            </button>
          </div>
        </Said>
      )
    }
  }
}

type SaidProps = {
  face: ReactNode
  name: string
  about?: ReactNode
  words: string
  children?: ReactNode
}

const Said = ({ face, name, about, words, children }: SaidProps) => (
  <>
    <div className="deck-said">
      <span className="deck-face">{face}</span>
      <div className="min-w-0 flex-1">
        <p className="deck-name">
          <b>{name}</b> {about && <span>{about}</span>}
        </p>
        <p className="deck-words" aria-live="polite">
          {quoted(words)}
        </p>
      </div>
    </div>
    {children}
  </>
)

const QUESTIONS = { duty: 'Що робиш?', past: 'Звідки ти?' } as const

type Question = keyof typeof QUESTIONS

type OfficerTalkProps = { game: GameState; role: OfficerRole; onDismiss: () => void }

const OfficerTalk = ({ game, role, onDismiss }: OfficerTalkProps) => {
  const [asked, setAsked] = useState<Question | undefined>(undefined)
  const [isLeaving, setLeaving] = useState(false)
  const officer = game.crew[role]
  const { title, wage, effect } = OFFICERS[role]
  if (!officer)
    return (
      <>
        <p className="deck-name">
          <b>{title}</b> <span>місце вільне</span>
        </p>
        <p className="deck-note">
          {effect}. Платня {wage} на день. Шукай у тавернах: щодня там інші люди.
        </p>
      </>
    )
  const words = isLeaving
    ? 'Проженеш мене, капітане? Завдатку не поверну.'
    : asked === 'duty'
      ? dutyOf(role, game.crew)
      : asked === 'past'
        ? pastOf(role, officer.name)
        : reportOf(role, game)
  const canLeave = dockedPort(game) !== undefined
  return (
    <Said
      face={<Person post={role} name={officer.name} portId={HOME} isSmall />}
      name={officer.name}
      about={`${title} · ${wage} на день`}
      words={words}
    >
      {isLeaving ? (
        <div className="deck-asks">
          <button type="button" className={INK_BUTTON} onClick={() => setLeaving(false)}>
            Лишайся
          </button>
          <button
            type="button"
            className={SEAL_BUTTON}
            onClick={() => {
              setLeaving(false)
              onDismiss()
            }}
          >
            Зійти на берег
          </button>
        </div>
      ) : (
        <div className="deck-asks">
          {(['duty', 'past'] as const).map((question) => (
            <button
              key={question}
              type="button"
              className={INK_BUTTON}
              aria-pressed={asked === question}
              onClick={() => setAsked(asked === question ? undefined : question)}
            >
              {QUESTIONS[question]}
            </button>
          ))}
          {canLeave && (
            <button type="button" className={INK_BUTTON} onClick={() => setLeaving(true)}>
              Звільнити
            </button>
          )}
        </div>
      )}
    </Said>
  )
}

/** The pay chest open: who draws how much of it each day. */
const PayTold = ({ game }: { game: GameState }) => {
  const { crew, stewards, captains, total } = payRollOf(game)
  return (
    <>
      <dl className="deck-pay">
        <PayLine label="Команда на борту" ducats={crew} />
        {stewards > 0 && <PayLine label="Управителі" ducats={stewards} />}
        {captains > 0 && <PayLine label="Капітани з командами" ducats={captains} />}
        <PayLine label="Усього на день" ducats={total} isTotal />
      </dl>
      {stewards > 0 && (
        <p className="deck-note">
          Управителі беруть платню з міської каси, а коли там порожньо, з банку.
        </p>
      )}
    </>
  )
}

const PayLine = ({
  label,
  ducats,
  isTotal = false,
}: {
  label: string
  ducats: number
  isTotal?: boolean
}) => (
  <div className={isTotal ? 'is-total' : ''}>
    <dt>{label}</dt>
    <dd>{formatDucats(ducats)}</dd>
  </div>
)
