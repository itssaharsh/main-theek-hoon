// How heavy is the first load, how quickly does a reply answer a tap, which way of drawing was chosen. node scripts/speed.mjs [slow-down of the processor]
import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: process.env.CHROME, args: [...(process.env.GPU ? ['--use-angle=gl-egl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(), c = await p.context().newCDPSession(p)
p.on('pageerror', e => console.log('ERROR', e.message))
let bytes = 0; const big = {}; await c.send('Network.enable'); const urls = {}
c.on('Network.requestWillBeSent', e => { urls[e.requestId] = e.request.url }); c.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; big[urls[e.requestId]?.split('/').slice(3).join('/')] = e.encodedDataLength })
if (process.argv[2]) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.argv[2] })
const t0 = Date.now(); await p.goto((process.env.AT || 'http://127.0.0.1:4791/') + '?look'); await p.waitForFunction(() => window.stage && !document.querySelector('#enter').disabled, null, { polling: 50, timeout: 90000 })
console.log('ready to enter after', Date.now() - t0, 'ms,', (bytes / 1e6).toFixed(2), 'MB', JSON.stringify(Object.fromEntries(Object.entries(big).sort((a, b) => b[1] - a[1]).slice(0, 5))))
await p.waitForTimeout(3500); console.log('drawn in way', await p.evaluate(() => stage.tier), 'after 3.5 s')
console.log('time between pictures:', JSON.stringify(await p.evaluate(async () => { const r = stage.renderer.info.render, o = []; let f = r.frame, l = performance.now(); while (o.length < 12) { await new Promise(requestAnimationFrame); if (r.frame !== f) { f = r.frame; o.push(performance.now() - l | 0); l = performance.now() } } return o })))
console.log('thinking for one picture (no drawing):', await p.evaluate(() => { const a = performance.now(); for (let i = 0; i < 60; i++) stage.frame(1 / 60, true); return ((performance.now() - a) / 60).toFixed(2) + ' ms' }))
await p.evaluate(() => { window.taps = []; for (const e of ['pointerdown', 'click']) addEventListener(e, ev => taps.push([e, performance.now() - ev.timeStamp | 0]), true) })
const tap = async (sel, seen) => { const box = await p.locator(sel).first().boundingBox({ timeout: 60000 }), a = Date.now(); await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await p.waitForFunction(seen, null, { polling: 10, timeout: 60000 }); return Date.now() - a }
console.log('door to first word on the screen', await tap('#enter', () => !document.querySelector('#talk').hidden && document.querySelector('#line').textContent), 'ms')
for (let i = 0; i < 6; i++) { await p.waitForFunction(() => !document.querySelector('#end').hidden || document.querySelector('.replies:not(.done) .reply'), null, { polling: 50, timeout: 60000 }); if (await p.evaluate(() => !document.querySelector('#end').hidden)) break; await p.waitForTimeout(60); console.log('reply marked after a tap', await tap('.reply:nth-child(2)', () => document.querySelector('.reply.picked') || !document.querySelector('.replies').children.length), 'ms') }
console.log('from finger to our code (ms):', JSON.stringify(await p.evaluate(() => taps)), 'way', await p.evaluate(() => stage.tier)); await b.close()
