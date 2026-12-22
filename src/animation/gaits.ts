// Distances in arena units. The animation consumes actual displacement,
// never the requested speed, so a change of gait cannot affect reach.
export type Gait = {
  half: number
  spread: number
  lift: number
  roll: number
  retreat: number
  sprint: number
  bias: number
}

// Wide guards can bring the trailing leg further under the hip. Preserve
// enough separation for narrower silhouettes, especially Juan's shoes.
export function stepSpread(gait: Gait, half: number, run: number) {
  return gait.spread - (1 - run) * half * (gait.spread ? 0.18 : 0.34)
}

// Visual recovery only, in 60 Hz ticks. A fresh input always takes priority.
export const riseTicks: Record<string, number> = {
  churumbel: 25,
  aj: 21,
  coca: 26,
  seba: 22,
  pilar: 23,
  lazaro: 20,
  juan: 27,
  emilio: 23,
  paco: 26,
  fede: 20,
}

// Bias favours one foot. Spread keeps narrow stances clear of the other shoe.
export const gaits: Record<string, Gait> = {
  churumbel: { half: 10, spread: 0, lift: 8, roll: 0.18, retreat: 0.87, sprint: 14, bias: 0.15 },
  aj: { half: 9.5, spread: 0, lift: 5, roll: 0.12, retreat: 0.9, sprint: 13, bias: -0.22 },
  coca: { half: 11.5, spread: 0, lift: 3.9, roll: 0.08, retreat: 0.83, sprint: 13, bias: 0.11 },
  seba: { half: 7.6, spread: 0, lift: 3.6, roll: 0.065, retreat: 0.92, sprint: 10, bias: 0 },
  pilar: { half: 11, spread: 0, lift: 7.5, roll: 0.15, retreat: 0.82, sprint: 13, bias: 0.06 },
  lazaro: { half: 10.5, spread: 3, lift: 8.5, roll: 0.19, retreat: 0.85, sprint: 13, bias: 0.04 },
  juan: { half: 8, spread: 7, lift: 5.4, roll: 0.09, retreat: 0.91, sprint: 9.5, bias: 0.16 },
  fedUp: { half: 9, spread: 7, lift: 7, roll: 0.13, retreat: 0.91, sprint: 10, bias: 0.1 },
  emilio: { half: 11, spread: 0, lift: 7.8, roll: 0.17, retreat: 0.84, sprint: 13, bias: -0.1 },
  paco: { half: 9.75, spread: 0, lift: 6.8, roll: 0.16, retreat: 0.82, sprint: 12, bias: 0.28 },
  fede: { half: 11.75, spread: 0, lift: 7, roll: 0.17, retreat: 0.84, sprint: 13.5, bias: 0.13 },
}
