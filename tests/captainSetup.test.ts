import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MAX_NAME_LENGTH } from '../src/data/captain.ts'
import { GOODS } from '../src/data/goods.ts'
import { STARTING_GOLD } from '../src/data/player.ts'
import { PORTS } from '../src/data/ports.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../src/data/ships.ts'
import { PORT_STATE, STATES } from '../src/data/states.ts'
import { createGame, START_PORTS, STARTING_PORT, type GameState } from '../src/state/game.ts'
import { CaptainSetup } from '../src/ui/CaptainSetup.tsx'
import { formatDucats } from '../src/ui/format.ts'

const noop = () => {}
const setup = (saved?: GameState) =>
  renderToStaticMarkup(createElement(CaptainSetup, { saved, onStart: noop, onBack: noop }))

describe('captain registration', () => {
  it('keeps the two name fields, their limits and independent dice controls', () => {
    const html = setup()
    expect(html.match(/<input /g)).toHaveLength(2)
    expect(html.match(new RegExp(`maxlength="${MAX_NAME_LENGTH}"`, 'gi'))).toHaveLength(2)
    expect(html).toContain('aria-label="Підказати ім’я"')
    expect(html).toContain('aria-label="Підказати назву"')
    expect(html.match(/type="submit"/g)).toHaveLength(1)
  })

  it('shows the real initial ship, treasury and port on the open page', () => {
    const page = setup().split('</form>')[0]!
    expect(page).toContain(SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase())
    expect(page).toContain(formatDucats(STARTING_GOLD))
    expect(page).toContain(`<h3>${PORTS[STARTING_PORT].name}</h3>`)
    expect(page).toContain(`/${STARTING_PORT}.webp`)
    expect(page).toContain('aria-haspopup="dialog"')
    expect(page).not.toContain('replace-save')
  })

  it('pairs every eligible port with its own panorama, state and local goods', () => {
    const choices = setup().split('<dialog')[1]!.match(/<button [^>]*aria-pressed="[\w]+"[^>]*>.*?<\/button>/gs)!
    expect(choices).toHaveLength(START_PORTS.length)
    for (const [index, id] of START_PORTS.entries()) {
      const choice = choices[index]
      expect(choice).toContain(`aria-pressed="${id === STARTING_PORT}"`)
      expect(choice).toContain(`/${id}.webp`)
      expect(choice).toContain(PORTS[id].name)
      expect(choice).toContain(STATES[PORT_STATE[id]].name)
      expect(choice).toContain(PORTS[id].produces.map((good) => GOODS[good].name).join(' · '))
    }
  })

  it('associates an existing save warning with the departure button', () => {
    const saved = { ...createGame(7, { captainName: 'Мартін Вега' }), day: 58 }
    const html = setup(saved)
    expect(html).toContain('aria-describedby="replace-save"')
    expect(html).toContain('id="replace-save"')
    expect(html).toContain('Мартін Вега, день 58')
  })
})
