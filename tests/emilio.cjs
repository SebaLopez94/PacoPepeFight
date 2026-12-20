const fighterTest = require('./helpers/fighter.cjs')

fighterTest('emilio', async ({ p, button, key, shot, label, mirror }) => {
  await mirror('Emilio El Palini', 'emilioRed', 'hover')
  await key('Enter')
  await key('Enter')
  await shot('vs')
  await key('Enter')
  await label('HORAS EXTRA  ·  +8 ENERGÍA')
  await key('r')
  await p.waitForFunction(
    () => window.labels.has('La última calá') || window.labels.has('LA ÚLTIMA CALÁ'),
  )
  await p.keyboard.down('d')
  await p.waitForTimeout(1700)
  await p.keyboard.up('d')
  await key('t')
  await label('¡MÁQUINA')
  await label('¡MÁQUINA A 180 BPM!')
})
