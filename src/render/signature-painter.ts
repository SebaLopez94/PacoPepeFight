import { bassWave } from './effects/excavator.ts'
import { boom } from './effects/boom.ts'
import { smokeWave } from './effects/trip.ts'
import { boarding } from '../fighters/lazaro.ts'
import { showBeat, travelStrike } from './effects/cabaret.ts'
import { lesson } from '../fighters/pilar.ts'
import { drawMarket } from './effects/market.ts'
import { espresso, soundWave } from './effects/indie.ts'
import { clamp } from '../core/content.ts'
import { stamp } from './effects/stickers.ts'
import type { Pose } from '../core/content.ts'
import type { Fighter, Match } from '../combat/combat.ts'
import { CanvasPainter, gold, ink } from './canvas-painter.ts'

export function drawSignature(paint: CanvasPainter, p: Fighter, pose: Pose, progress: number, m: Match) {
  const action = p.action
  if (!action) return
  const move = p.moves[action.key],
    frame = action.age - move.start + progress
  if (move.pose === 'finger' && frame >= 0 && frame < 24) {
    const pop = Math.min(1, (frame + 1) / 3, (24 - frame) / 5)
    boom(paint.c, clamp(p.x + p.face * 42, 81, 559), p.y - 181, 0.77 * pop)
  }
  if (frame < 0 || frame >= move.active) return
  const c = paint.c
  c.save()
  c.translate(p.x, p.y)
  c.scale(p.face, 1)
  if (p.profile.rig === 'lazaro' && !action.low && !action.air)
    travelStrike(c, action.key, frame, move.active)
  if (p.profile.rig === 'seba' && !action.low && !action.air) {
    if (action.key === 'upper') espresso(c, frame, 30, -133, true)
    if (action.key === 'jab' || action.key === 'punch')
      espresso(c, frame, action.key === 'jab' ? 59 : 72, action.key === 'jab' ? -104 : -94, false)
  }
  if (move.pose === 'springBox') {
    const phase = (frame % move.beat!) / move.beat!
    const tip = move.reach - 12 * phase
    for (let j = 0; j < 5; j++) {
      const x = tip - j * 9
      paint.rect(x, -94 - (j % 2) * 4, 6, 3, j % 2 ? '#ffc449' : '#fff3ae')
    }
    stamp(c, 'spark', tip, -92, 1.9 - phase)
  } else if (move.pose === 'monologue') {
    const beat = frame % move.beat!
    for (let j = 0; j < 16; j++) {
      const x = 49 + j * 6
      const height = 4 + 29 * Math.sin((j + 1) * 0.18) * Math.sin(beat * 0.42 - j) ** 2
      paint.rect(x, -96 - height, 5, height * 2, ink)
      paint.rect(x + 1, -94 - height, 3, height * 2 - 4, j < beat * 1.5 ? gold : '#87eaff')
    }
  } else if (move.pose === 'mix') {
    bassWave(c, frame, move.reach)
  } else if (move.pose === 'finger' || move.pose === 'doubleShot') {
    const pulse = frame % (move.beat ?? move.active)
    if (pulse < 5) {
      paint.glow(88, -103, 29, '#ffb510b0')
      stamp(c, 'spark', 88, -103, 2.6 - pulse * 0.4)
      if (move.beat) {
        paint.rect(96, -107, move.reach - 96, 7, '#ec5524')
        paint.rect(96, -106, move.reach - 96, 3, '#fff193')
        stamp(c, 'spark', move.reach, -103, 1.8)
      }
    }
  } else if (move.pose === 'code') {
    showBeat(c, paint.art.cabaret, frame, move.beat!, (m.players[1 - p.id].x - p.x) * p.face)
  } else if (move.pose === 'order') {
    const progress = (frame % move.beat!) / move.beat!
    const last = frame >= move.active - move.beat!
    const color = last ? '#ff3b4c' : '#6fffe0'
    paint.glow(57, -95, 55, color + '88')
    for (let j = 0; j < 3; j++) {
      const x = 82 + (move.reach - 82) * ((progress + j / 3) % 1)
      c.beginPath()
      c.moveTo(x - 11, -124)
      c.lineTo(x, -99)
      c.lineTo(x - 11, -74)
      c.strokeStyle = ink
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = color
      c.lineWidth = 3
      c.stroke()
    }
  } else if (move.pose === 'headphones') {
    paint.glow(58, -101, 48, '#ff884680')
    if (frame >= move.active - move.beat!) drawMarket(c, frame, move)
    else soundWave(c, frame, move.beat!, move.reach)
  } else if (move.pose === 'crate') {
    stamp(c, 'note', -42 - frame * 2, -95 - 12 * Math.sin(frame * 0.2), 1.6)
    for (let i = 0; i < 5; i++)
      paint.rect(-94 + ((frame * 8 + i * 5) % 26), -19 - i * 12, 22, 2, i % 2 ? gold : '#fff')
  } else if (p.profile.rig === 'coca' && action.key === 'super') {
    smokeWave(c, frame, move.reach)
  } else if (move.pose === 'cooler') {
    for (let i = 0; i < 6; i++)
      paint.rect(-80 + ((frame * 4 + i * 7) % 22), -9 - i * 9, 15, 2, i % 2 ? '#80edff' : '#fff8b6')
  } else if (move.pose === 'solo') {
    const phase = (frame % (move.beat ?? 10)) / (move.beat ?? 10)
    paint.glow(30, -75, 100, '#fc1d5980')
    for (let j = 0; j < 3; j++) {
      const t = (phase + j / 3) % 1
      const x = 42 + t * (move.reach - 50)
      c.strokeStyle = ['#ffe636', '#1affd3', '#ff56a9'][j]
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x - 16, -138)
      c.lineTo(x, -114)
      c.lineTo(x - 6, -100)
      c.lineTo(x + 7, -83)
      c.lineTo(x - 9, -57)
      c.stroke()
      const y = -142 + Math.sin(t * 7) * 19
      paint.rect(x - 8, y, 9, 6, ink)
      paint.rect(x - 1, y - 14, 4, 19, ink)
      paint.rect(x - 7, y, 7, 5, gold)
      paint.rect(x - 1, y - 13, 3, 14, gold)
      paint.rect(x + 2, y - 13, 5, 4, gold)
    }
  } else if (pose === 'sneeze') {
    for (let i = 0; i < 8; i++) {
      const travel = i * 3 + frame * 3
      paint.rect(19 + travel, -70 - Math.min(26, travel) + ((i % 3) - 1) * (frame + 2), 2, 2, '#dafff7')
    }
  } else if (move.pose === 'stride') {
    for (let i = 0; i < 4; i++)
      paint.rect(-94 + (((frame + i) * 9) % 26), -30 - i * 17, 22, 2, '#83fed9')
  }
  c.restore()
  if (move.pose === 'code') {
    const i = Math.floor(frame / move.beat!)
    const x = clamp(p.x + 128 * p.face, 70, 570)
    paint.rect(x - 69, p.y - 190, 138, 26, ink)
    paint.rect(x - 67, p.y - 188, 134, 2, '#71fff2')
    paint.text(boarding[i], x, p.y - 170, 15, i === boarding.length - 1 ? gold : '#fff')
  }
  if (move.pose === 'order') {
    const index = Math.floor(frame / move.beat!)
    const last = index === lesson.length - 1
    const x = clamp(p.x + p.face * 114, 85, 555)
    const y = p.y - 164 - Math.min(5, frame % move.beat!)
    const w = last ? 158 : 94
    c.save()
    c.translate(x, y)
    c.rotate(last ? -0.08 : 0.045)
    paint.rect(-w / 2, -18, w, 36, ink)
    paint.rect(-w / 2 + 2, -16, w - 4, 32, last ? '#ff3846' : '#dfa670')
    paint.rect(-w / 2 + 5, -13, w - 10, 26, last ? '#871134' : '#104439')
    paint.text(lesson[index], 0, 7, 19, last ? gold : '#fff')
    c.restore()
  }
  if (p.profile.rig === 'seba' && action.key === 'upper')
    paint.text('¡93 GRADOS!', clamp(p.x, 70, 570), p.y - 158, 13, gold)
  if (move.pose === 'headphones') {
    const n = Math.min(10, 6 + Math.floor(frame / move.beat!))
    const x = clamp(p.x + p.face * 97, 90, 550)
    paint.rect(x - 75, p.y - 198, 150, 25, ink)
    paint.rect(x - 72, p.y - 196, 144, 2, n === 10 ? gold : '#77ffe2')
    paint.text(n + ' OYENTES AL MES', x, p.y - 180, 14, n === 10 ? gold : '#fff')
  }
  if (p.profile.rig === 'coca' && action.key === 'upper')
    paint.text('¡NIVEL 60!', clamp(p.x, 40, 600), p.y - 176, 13, gold)
  if (pose === 'sneeze')
    paint.text('¡ACHÍS!', clamp(p.x + p.face * 47, 36, 604), p.y - 116, 14, '#cbfff8')
  if (p.profile.rig === 'aj' && action.key === 'upper') {
    stamp(c, 'fever', clamp(p.x - p.face * 39, 16, 624), p.y - 152, 2)
    paint.text('37,1 °C', clamp(p.x, 32, 608), p.y - 150, 13, gold)
  }
}
