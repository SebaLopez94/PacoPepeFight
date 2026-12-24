import type { Attack } from '../core/content.ts'

export type Command = { key: Attack; low: boolean; limited?: boolean; diving?: boolean }
export type Pending = Command & { expires: number; link: boolean; next?: Command }
export type Action = {
  key: Attack
  fromStep?: boolean
  limited?: boolean
  diving?: boolean
  age: number
  lastHit: number
  targetX?: number
  triggered?: boolean
  low: boolean
  air: boolean
  charge?: number
  blocked?: boolean
  superScale?: number
  kickback?: { at: number; strength: number }
}
export type Box = { x: number; y: number; w: number; h: number }
export type Effect = {
  kind:
    | 'hit'
    | 'block'
    | 'shatter'
    | 'evade'
    | 'feint'
    | 'grip'
    | 'tech'
    | 'collide'
    | 'clash'
    | 'clashCue'
    | 'clashResult'
    | 'throw'
    | 'swing'
    | 'takeoff'
    | 'land'
    | 'super'
    | 'finish'
    | 'start'
    | 'sneeze'
    | 'guitar'
    | 'goal'
    | 'smoke'
    | 'trip'
    | 'signature'
    | 'sniff'
    | 'arrival'
    | 'level'
    | 'coin'
    | 'profit'
    | 'bell'
    | 'chalk'
    | 'climax'
    | 'drone'
    | 'boarding'
    | 'cabaret'
    | 'break'
    | 'cancel'
    | 'perfect'
    | 'wall'
    | 'charged'
    | 'boom'
    | 'snap'
    | 'kickDrum'
    | 'hydraulic'
    | 'pour'
    | 'voiceNote'
    | 'brew'
    | 'record'
    | 'groove'
    | 'sip'
  interrupted?: boolean
  force?: number
  direction?: number
  low?: boolean
  counter?: boolean
  attack?: Attack
  x: number
  y: number
  player: number
}
export type Projectile = {
  owner: number
  x: number
  y: number
  dx: number
  life: number
  sideBAge?: number
  diveAge?: number
}
export type ResponsePose = 'face' | 'body' | 'leg' | 'upper' | 'stagger' | 'guard'
export type Impact = {
  response: ResponsePose
  x: number
  y: number
  direction: number
  air: boolean
  charged: boolean
  superScale?: number
  perfect: boolean
  projectile: boolean
  owner: number
  key: Attack
  last: boolean
  blocked: boolean
  counter: boolean
  low: boolean
  rage: boolean
}
