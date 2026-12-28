// Plays the game in a browser and takes pictures. CHROME=... node scripts/play.mjs <folder> <width> <height> <floor 1-7> <lang> <how each round goes: w or l, such as llw> [wav file for the microphone]
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { worded } from '../src/lines.js'
const [out, w, h, floor, lang, plan, wav] = process.argv.slice(2), read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const hers = process.env.WHO === 'kabir' ? read('kabir.json') : {}, [cases, talks, twists] = ['cases', 'talks', 'judge'].map(f => read(f + '.json').map(r => worded(r, hers[r.id]))), t0 = Date.now(), say = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...x)
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(wav ? ['--use-file-for-fake-audio-capture=' + wav + '%noloop'] : [])] })
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: +w < 800 })).newPage()
p.on('pageerror', e => say('ERROR', e.message)); p.on('response', r => { if (r.status() >= 400) say(r.status(), r.url().split('/').slice(3).join('/')) })
if (!process.env.REAL) await p.addInitScript(() => { const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { this.playbackRate.value = 6; return s.apply(this, a) } }) // quicker than real time
if (process.env.DPR) await p.addInitScript(() => { const s = setTimeout; window.setTimeout = (f, ms) => s(f, ms === 1900 ? 8000 : ms) }) // large pictures take longer to shoot, so the map stands still
if (process.env.VIA) await p.goto(process.env.VIA) // a share link opens the door first
let bytes = 0; const net = await p.context().newCDPSession(p); await net.send('Network.enable'); await net.send('Network.setCacheDisabled', { cacheDisabled: true }); net.on('Network.loadingFinished', e => { bytes += e.encodedDataLength })
let n = 0; const shot = async name => p.screenshot({ path: out + '/' + String(n++).padStart(2, '0') + '-' + name + '.png' })
await p.goto((process.env.AT || 'http://127.0.0.1:4791/') + (floor > 1 ? '?open&' : '?') + (process.env.DOOR ? 'door&' : '') + 'lang=' + lang + (process.env.ROUND ? '&round=' + process.env.ROUND : '')); await p.waitForFunction(() => !document.querySelector('#enter').disabled); await p.waitForTimeout(600); say((bytes / 1e6).toFixed(2) + ' MB until the door opens')
await shot('door'); if (process.env.WHO) await p.locator('[data-who=' + process.env.WHO + ']').click(); const press = async l => +w < 800 ? l.tap() : l.click()
await press(+floor > 1 ? p.locator('.room').nth(floor - 1) : p.locator('#enter'))
const lineIs = l => (lang === 'en' ? l.en : l.say)
for (const how of plan) {
  let step = 0, round = null; await p.waitForSelector('.replies:not(.done) .reply', { timeout: 60000 }); say((bytes / 1e6).toFixed(2) + ' MB so far')
  for (;;) {
    await p.waitForFunction(() => document.querySelector('.replies:not(.done) .reply') || !document.querySelector('#down').hidden, null, { polling: 60, timeout: 60000 })
    if (await p.isVisible('#down')) break
    const line = await p.textContent('#line'), texts = await p.$$eval('.reply span', x => x.map(e => e.textContent)), key = lang === 'en' ? 'en' : 'text'
    const twist = twists.find(t => t.nodes.n1.replies.every(r => texts.includes(r[key])))
    if (twist) { await shot('twist'); say(twist.id, '|', line, '|', texts[0]); await press(p.locator('.reply').first()); await p.waitForFunction(() => document.querySelector('.replies.done')); continue } // the judge's; the round goes on after it
    round ||= [...cases, ...talks.map(t => ({ ...t, steps: [t.nodes[t.start]] }))].find(c => c.steps[0].replies.every(r => texts.includes(r[key])))
    if (!round) { say('unknown round', line); process.exit(1) }
    step++; const want = round.way?.[step], node = round.nodes && Object.values(round.nodes).find(q => q.replies.every(r => texts.includes(r[key])))
    let i = node ? node.replies.findIndex(r => (how === 'w') === ['heart', 'okay'].includes(r.outcome)) : how === 'w' && want ? want - 1 : (want ? 0 : step % 4)
    const text = (node || round.steps[step - 1]).replies[Math.max(0, i)][key]
    if (step < 3 || process.env.ALL) await shot('ask'); say(round.id, '|', line, '|', text)
    if (wav && step === 1) { await press(p.locator('#mic')); await p.waitForSelector('.replies.done', { timeout: 25000 }); say('SPOKE', await p.textContent('.reply.picked')) } else await press(p.locator('.reply').filter({ has: p.getByText(text, { exact: true }) }).first())
    await p.waitForFunction(() => document.querySelector('.replies.done') || !document.querySelector('.reply'), null, { polling: 30 }); await p.waitForTimeout(50)
  }
  await p.waitForTimeout(1500); await shot('close'); say(how, (await p.textContent('#line')), '|', await p.getAttribute('#hearts', 'aria-label'), '|', await p.textContent('#down'))
  await press(p.locator('#down')); await p.waitForTimeout(300)
  await p.waitForFunction(() => document.querySelector('#hear') || !document.querySelector('#end').hidden || !document.querySelector('#house').hidden, null, { timeout: 60000 })
  if (await p.isVisible('#hear')) { await shot('door'); say('DOOR', await p.textContent('#line'), '|', await p.innerText('#replies')); await press(p.locator('.reply').nth(process.env.STAY ? 1 : 0)); await p.waitForTimeout(500); await shot('door-after'); say('SHE', await p.textContent('#line'), '|', await p.getAttribute('#hearts', 'aria-label'))
    await p.waitForFunction(() => !document.querySelector('#end').hidden || !document.querySelector('#house').hidden, null, { timeout: 60000 }) }
  if (await p.isVisible('#end')) { await p.waitForTimeout(400); await shot('end'); say('END', (await p.innerText('#end')).replace(/\n+/g, ' / '))
    if (!process.env.AGAIN) break
    await press(p.locator('#again')); await p.waitForSelector('.replies:not(.done) .reply', { timeout: 60000 }); await shot('again'); say('AGAIN', await p.textContent('#where'), '|', await p.getAttribute('#hearts', 'aria-label')); break }
  if (await p.isVisible('#house')) { await p.waitForTimeout(process.env.DPR ? 2600 : 1750); await shot('map') }
}
await b.close()
