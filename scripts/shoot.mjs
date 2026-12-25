// Our own pictures of the game. node scripts/shoot.mjs <out.png> <width> <height> "<script to run on the page>" [ms to wait]
import { chromium } from 'playwright-core'
const [out, w, h, code = '', ms = '1500'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.CHROME, args: [...(process.env.GPU ? ['--use-angle=gl-egl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1) })
p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('PAGE', m.text()) }); p.on('pageerror', e => console.log('ERROR', e.message))
await p.goto((process.env.AT || 'http://127.0.0.1:4791/') + '?look'); await p.waitForFunction(() => window.stage, null, { timeout: 90000 })
if (code) await p.evaluate(code)
await p.waitForTimeout(+ms); await p.evaluate(() => { stage.renderer.setAnimationLoop(null); stage.tier = 0; for (let i = 0; i < 45; i++) stage.frame(1 / 30) }) // slow machines: let it settle, then hold still
await p.screenshot({ path: out, timeout: 90000 }); await b.close()
