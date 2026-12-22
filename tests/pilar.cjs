const assert = require('node:assert/strict')
const fighterTest = require('./helpers/fighter.cjs')

fighterTest('pilar', async ({ p, button, key, shot, label, mirror }) => {
  // Wait for the simulated fighter to recover, even when Chrome drops frames.
  await p.evaluate(async () => {
    const { Match } = await import('game/combat/combat.ts')
    const step = Match.prototype.step
    Match.prototype.step = function (...args) {
      const result = step.apply(this, args)
      const rival = this.players[1]
      window.rivalReady = !this.finale && !this.freeze && !rival.stun && !rival.down && !rival.action
      return result
    }
  })
  await mirror('Pilar', 'pilarMint', 'keyboard')
  await key('Enter')
  await key('Enter')
  await p.waitForTimeout(300)
  await shot('vs')
  await key('Enter')
  await key('q')
  await label('Este ha entregado en blanco.')
  await shot('marking')
  await p.waitForTimeout(2100)
  await key('r')
  await label('¡SACAD MEDIO FOLIO!')
  await p.waitForTimeout(350)
  await shot('plane')
  await p.waitForTimeout(850)
  await p.keyboard.down('d')
  await key('r')
  await label('¡PARTE DIRECTO A ISÉNECA!')
  await p.keyboard.up('d')
  await p.waitForTimeout(240)
  await shot('tablet')
  await p.waitForTimeout(900)
  await key('t')
  await label('WENT')
  await shot('lesson')
  await label('4 GOLPES')
  await label('¡SIN RECREO!')
  await shot('finish')
  await p.waitForFunction(() => window.rivalReady, undefined, { timeout: 8000 })
  await p.evaluate(() => window.labels.clear())
  await key('i')
  await label('¡SIN RECREO!')
  await shot('reverse')
  await key('Escape')
  await button('Cómo jugar').click()
  assert.match(await p.locator('.guide').innerText(), /Go, went… ¡a septiembre!/)
})
