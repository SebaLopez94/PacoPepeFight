import { ranges } from '../core/preferences.ts'
import type { Direction, Selection } from '../ui/roster.ts'
import type { Input, Settings } from '../core/content.ts'
import { Match } from '../combat/combat.ts'
import { Peer } from './peer.ts'
import { encode, Rollback } from './rollback.ts'

// Both peers must consume buffered inputs on the same simulation tick.
const simulationVersion = 9

type Navigation = {
  error: (reason: string) => void
  lobby: () => void
  update: () => void
  launch: () => void
  results: () => void
}

function index(n: unknown, length: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < length
}

// Only the host chooses the stage and rules. Each side locks its own seat.
// Lobby, inputs and rematch messages share an ordered channel, so a new match
// cannot receive stale inputs from the previous one.
export class Session {
  readonly peer: Peer
  private draft: Selection
  private nav: Navigation
  private settings: Settings
  private votes = [false, false]
  private state: 'room' | 'playing' | 'results' = 'room'
  private otherScore = ''
  private localFinished = false
  ready = false
  stage: number
  game?: Rollback
  private stalledSince?: number
  constructor(id: string, draft: Selection, stage: number, settings: Settings, nav: Navigation) {
    this.nav = nav
    this.stage = stage
    this.settings = structuredClone(settings)
    this.draft = draft
    draft.reset('versus')
    this.peer = new Peer(
      id,
      {
        status: () => {
          if (this.peer.online) this.sync('hello')
          nav.update()
        },
        error: nav.error,
        message: (m) => this.receive(m),
        input: (frame, mask) => {
          if (!this.game || this.state !== 'playing') return
          if (!this.game.receive(frame, mask)) this.fail()
        },
      },
      draft.scope,
    )
  }
  get rules() {
    return this.settings
  }
  get locked() {
    return this.draft.ready[this.peer.seat]
  }
  get voted() {
    return this.votes[this.peer.seat]
  }
  get challenged() {
    return this.votes[1 - this.peer.seat]
  }
  private fail() {
    this.peer.close()
    this.nav.error('Partida desincronizada. Actualizad la página y cread otra sala.')
  }
  private sync(t: 'hello' | 'pick' | 'lock') {
    const { seconds, wins } = this.settings
    this.peer.send({
      t,
      version: simulationVersion,
      scope: this.draft.scope,
      pick: this.draft.positions[this.peer.seat],
      map: this.stage,
      seconds,
      wins,
    })
  }
  pick(n: number) {
    if (this.locked || !index(n, this.draft.fighters.length)) return
    this.draft.positions[this.peer.seat] = n
    if (this.peer.online) this.sync('pick')
    this.nav.update()
  }
  move(direction: Direction) {
    if (direction === 'up' || direction === 'down') return this.map(direction === 'up' ? -1 : 1)
    const count = this.draft.fighters.length
    const position = this.draft.positions[this.peer.seat]
    this.pick((position + (direction === 'left' ? -1 : 1) + count) % count)
  }
  map(delta: number) {
    if (this.peer.seat || this.locked) return
    this.stage = (this.stage + delta + this.draft.stages.length) % this.draft.stages.length
    if (this.peer.online) this.sync('pick')
    this.nav.update()
  }
  lock() {
    if (!this.ready || this.locked) return
    this.draft.lock(this.peer.seat)
    this.sync('lock')
    this.checkStart()
  }
  private checkStart() {
    if (this.draft.ready.every(Boolean)) this.launch()
    else this.nav.update()
  }
  private launch() {
    this.stalledSince = undefined
    this.votes = [false, false]
    this.localFinished = false
    this.otherScore = ''
    this.state = 'playing'
    this.game = new Rollback(new Match('versus', this.settings, this.draft.picks), this.peer.seat)
    this.nav.launch()
  }
  get stalled() {
    return this.stalledSince !== undefined
  }
  waitTime(now: number) {
    return this.stalledSince === undefined ? 0 : now - this.stalledSince
  }
  // Read controls only on a frame that can actually be sent. A prediction
  // stall must preserve taps until the first frame after the peer catches up.
  advance(now: number, readInput: () => Input) {
    const net = this.game!
    if (net.stalled) this.stalledSince ??= now
    else {
      const mask = encode(readInput())
      this.peer.input(net.frame, mask)
      net.advance(mask)
      this.stalledSince = undefined
    }
    net.match.events = net.drain(net.match.events)
    return net.match
  }
  finish() {
    if (!this.localFinished) {
      this.localFinished = true
      this.peer.send({ t: 'end', score: this.game!.match.score.join('-') })
    }
    if (this.otherScore) {
      if (this.otherScore !== this.game!.match.score.join('-')) return this.fail()
      this.state = 'results'
      this.nav.results()
    }
  }
  rematch() {
    if (this.voted) return
    this.votes[this.peer.seat] = true
    this.peer.send({ t: 'again' })
    if (this.challenged) this.launch()
    else this.nav.update()
  }
  lobby() {
    this.peer.send({ t: 'room' })
    this.reset()
  }
  private reset() {
    this.stalledSince = undefined
    this.state = 'room'
    this.game = undefined
    this.votes = [false, false]
    this.draft.resetReady()
    this.nav.lobby()
  }
  private receive(m: Record<string, unknown>) {
    const rival = 1 - this.peer.seat
    if (m.t === 'end' && this.game && this.state === 'playing') {
      if (typeof m.score !== 'string' || !/^[0-3]-[0-3]$/.test(m.score)) return this.fail()
      this.otherScore = m.score
      if (this.localFinished) this.finish()
      return
    }
    if (this.state === 'results') {
      if (m.t === 'room') this.reset()
      else if (m.t === 'again') {
        this.votes[rival] = true
        if (this.voted) this.launch()
        else this.nav.update()
      }
      return
    }
    if (this.state !== 'room' || typeof m.t !== 'string' || !['hello', 'lock', 'pick'].includes(m.t))
      return
    if (m.version !== simulationVersion || m.scope !== this.draft.scope) {
      this.peer.close()
      return this.nav.error('Versiones de juego distintas. Actualizad la página y cread otra sala.')
    }
    if (this.draft.ready[rival] || !index(m.pick, this.draft.fighters.length)) return this.fail()
    if (rival === 0) {
      if (
        !index(m.map, this.draft.stages.length) ||
        !index(m.seconds, ranges.seconds[1] + 1) ||
        m.seconds < ranges.seconds[0] ||
        !index(m.wins, ranges.wins[1] + 1) ||
        m.wins < ranges.wins[0]
      )
        return this.fail()
      this.stage = m.map
      this.settings.seconds = m.seconds
      this.settings.wins = m.wins
    }
    this.ready = true
    this.draft.positions[rival] = m.pick
    if (m.t === 'lock') this.draft.lock(rival)
    this.checkStart()
  }
}
