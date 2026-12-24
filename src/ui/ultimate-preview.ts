// Optional, local-only editor view. It never joins a room or saves settings.
import { AssetStore, loadGame } from '../packs/assets.ts'
import { Match } from '../combat/combat.ts'
import { defaults, input, moves, palette, rules } from '../core/content.ts'
import type { Profile } from '../core/content.ts'
import { Renderer } from '../render/renderer.ts'
import { compileScene, mechanics, templates, ultimateMove } from '../ultimates/catalog.ts'
import type { UltimateKind, Template } from '../ultimates/catalog.ts'

const game = await loadGame()
const store = new AssetStore(game)
await store.preload()
const panel = document.createElement('main')
panel.id = 'studio'
panel.innerHTML = `
<header><h1>Laboratorio de definitivas</h1><a>Volver al juego ↗</a></header>
<div class="workbench">
<section>
<canvas aria-label="Ensayo de combate" width="1280" height="720"></canvas>
<div class="transport">
<button id="play">Pausa</button><button id="restart" aria-label="Reiniciar">↺</button>
<button id="prev" aria-label="Fotograma anterior">−1</button>
<button id="next" aria-label="Fotograma siguiente">+1</button>
<input type="range" min="0" max="230" value="0" aria-label="Fotograma">
<output></output>
</div>
</section>
<aside>
<label>Luchador<select id="owner"></select></label>
<label>Rival<select id="target"></select></label>
<label>Mecánica<select id="kind"></select></label>
<label>Plantilla<select id="theme"></select></label>
<label>Ensayo<select id="case"></select></label>
<label>Velocidad<select id="speed"></select></label>
</aside>
</div>
<footer><span id="status" role="status"></span><span id="phase"></span></footer>`
document.body.classList.add('studio-open')
document.body.append(panel)
const back = new URL(location.href)
back.searchParams.delete('preview')
back.searchParams.delete('fighter')
panel.querySelector('a')!.href = back.href
const canvas = panel.querySelector('canvas')!
const view = new Renderer(canvas, store.images, defaults())
view.arena = game.stages[0]
const scrub = panel.querySelector('input')!
const play = panel.querySelector<HTMLButtonElement>('#play')!
const caption = panel.querySelector('output')!
const status = panel.querySelector<HTMLElement>('#status')!
const phase = panel.querySelector<HTMLElement>('#phase')!
const select = (id: string, options: string[]) => {
  const field = panel.querySelector<HTMLSelectElement>('#' + id)!
  options.forEach((name) => field.add(new Option(name, name)))
  return field
}
const names = game.fighters.map((f) => f.name)
const owner = select('owner', names),
  target = select('target', names)
const requested = new URLSearchParams(location.search).get('fighter')
owner.selectedIndex = Math.max(
  0,
  game.fighters.findIndex((f) => f.id === requested),
)
target.selectedIndex = owner.selectedIndex === 0 ? 1 : 0
const kind = select('kind', ['Original', ...Object.keys(mechanics)])
kind.disabled = !game.fighters[0].sprites
const theme = select('theme', ['Original', ...Object.keys(templates)])
const scenario = select('case', [
  'Impacto',
  'KO',
  'Defensa',
  'Fuera de alcance',
  'Interrupción',
  'Choque',
])
const speed = select('speed', ['1×', '½×', '¼×'])
const cases = ['hit', 'ko', 'guard', 'miss', 'interrupt', 'clash']
let frame = 0,
  playing = true,
  loading = false,
  generation = 0
let match: Match, pair: Profile[]
let mode: string
function reset() {
  frame = 0
  match = new Match('versus', defaults(), pair)
  match.phase = 'playing'
  const [a, b] = match.players
  a.energy = b.energy = rules.maxEnergy
  a.x = a.previousX = mode === 'miss' ? 60 : 245
  b.x = b.previousX = mode === 'miss' ? 580 : 306
  if (mode === 'ko') b.hp = 1
  view.reset()
}
async function setup() {
  const version = ++generation
  loading = true
  const base = game.fighters[owner.selectedIndex]
  const which = kind.selectedIndex ? (kind.value as UltimateKind) : base.ultimate.kind
  const plan = theme.selectedIndex
    ? {
        ...compileScene(
          which,
          { template: theme.value as Template },
          base.ultimate.palette.primary,
          'preview',
        ),
        choreography: base.ultimate.choreography,
        prop: base.ultimate.prop,
        background: base.ultimate.background,
      }
    : { ...base.ultimate, kind: which, animated: !!kind.selectedIndex || base.ultimate.animated }
  const superMove = kind.selectedIndex
    ? { ...ultimateMove(moves.super, which!, game.balanceVersion), name: base.moves.super.name }
    : base.moves.super
  const actor = { ...base, ultimate: plan, moves: { ...base.moves, super: superMove } }
  pair = [actor, game.fighters[target.selectedIndex]]
  mode = cases[scenario.selectedIndex]
  status.textContent = 'Preparando el combate…'
  await store.select(pair)
  if (version !== generation) return
  if (pair.some((f, i) => !store.images[f.sprites ? palette(pair, i) : 'arcade_' + f.rig])) {
    status.textContent = 'No se pudo cargar el atlas. Vuelve a elegir el luchador.'
    return
  }
  reset()
  loading = false
  status.textContent = superMove.name + '   /   ' + (which ?? 'kit') + '   /   ' + plan.template
  panel.style.setProperty('--accent', plan.palette.primary)
  draw()
}
function step() {
  const [a] = match.players
  const first = frame === 0,
    action = a.action
  const counter = a.profile.ultimate.kind === 'counter'
  const bait =
    counter &&
    action?.key === 'super' &&
    action.age === 6 &&
    !match.freeze &&
    (mode === 'hit' || mode === 'ko')
  const guard =
    mode === 'guard'
      ? a.profile.ultimate.kind === 'environment'
        ? (['right', 'down'] as const)
        : (['right'] as const)
      : []
  const rival =
    first && mode === 'clash'
      ? input([], ['super'])
      : (first && mode === 'interrupt') || bait
        ? input([], ['jab'])
        : input([...guard])
  match.step([first ? input([], ['super']) : input(), rival])
  view.effects(match)
  frame++
}
function draw() {
  view.fight(match, (frame * 1000) / rules.hz, 0)
  scrub.value = String(frame)
  caption.textContent = String(frame).padStart(3, '0') + ' / ' + scrub.max
  const [a, b] = match.players
  const move = a.moves.super
  const label = match.clash
    ? 'Choque'
    : match.finale?.ko
      ? 'KO'
      : match.finale
        ? 'Remate'
        : b.guard
          ? 'Bloqueo'
          : a.stun
            ? 'Interrupción'
            : !a.action
              ? 'Reposo'
              : !a.action.age
                ? 'Activación'
                : a.action.age < move.start
                  ? 'Carga'
                  : a.action.age < move.start + move.active
                    ? 'Ataque'
                    : 'Recuperación'
  phase.textContent =
    label +
    '   ·   ' +
    (a.combo || 0) +
    (a.combo === 1 ? ' golpe' : ' golpes') +
    '   ·   ' +
    b.hp +
    ' PV'
}
function pause(value: boolean) {
  playing = !value
  play.textContent = value ? 'Reproducir' : 'Pausa'
}
play.onclick = () => pause(playing)
panel.querySelector<HTMLButtonElement>('#restart')!.onclick = () => {
  if (!loading) {
    reset()
    draw()
    pause(false)
  }
}
function seek(end: number) {
  if (loading) return
  pause(true)
  if (frame > end) reset()
  while (frame < end) step()
  draw()
}
scrub.oninput = () => seek(scrub.valueAsNumber)
panel.querySelector<HTMLButtonElement>('#prev')!.onclick = () => seek(Math.max(0, frame - 1))
panel.querySelector<HTMLButtonElement>('#next')!.onclick = () =>
  seek(Math.min(Number(scrub.max), frame + 1))
for (const field of [owner, target, theme, kind, scenario])
  field.onchange = () => {
    void setup()
  }
await setup()
document.getElementById('boot')?.remove()
let last = performance.now(),
  carry = 0
function animate(now: number) {
  if (!loading && playing) {
    carry += (Math.min(100, now - last) * rules.hz) / 1000 / 2 ** speed.selectedIndex
    if (carry >= 1) {
      while (carry >= 1) {
        if (frame === Number(scrub.max)) reset()
        step()
        carry--
      }
      draw()
    }
  }
  last = now
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
