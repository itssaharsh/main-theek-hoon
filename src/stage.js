// The room, Riya and the hole. Everything that is drawn; it knows nothing about questions.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const MOODS = ['sweet', 'laugh', 'ice', 'doubt', 'angry', 'hurt', 'wide']
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp

export async function makeStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0b0806')
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40)
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [room, riya] = await Promise.all(['models/room.glb', 'models/riya.glb'].map(u => loader.loadAsync(u)))

  room.scene.traverse(o => { if (o.isMesh) o.material.toneMapped = false })
  scene.add(room.scene)
  const slab = room.scene.getObjectByName('slab'), fan = room.scene.getObjectByName('fan')
  const cushion = room.scene.getObjectByName('cushion')?.clone() // the one on the bed stays; this one flies
  if (cushion) { cushion.visible = false; scene.add(cushion) }

  // light from the room: a soft warm key in front, the table lamp behind her on the right, the window behind her on the left
  const lights = [['#ffdcb8', 3.4, -1.1, 2.3, 2.3], ['#ff9a4a', 4.2, 1.5, 1.35, -1.5], ['#86a9ff', 3.4, -1.6, 1.9, -1.5]].map(([c, i, x, y, z]) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(0, 1.2, 0); scene.add(l, l.target); return l })
  const key = lights[0]; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012
  Object.assign(key.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.9, near: 0.5, far: 6 }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  scene.add(new THREE.HemisphereLight('#ffe9d0', '#6a4636', 0.55))
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(scene, 0.03, 0.05, 40, { position: new THREE.Vector3(0, 1.4, 0.2) }).texture; scene.environmentIntensity = 0.85; pm.dispose()

  const her = riya.scene, bone = {}, faces = []
  scene.add(her)
  her.traverse(o => {
    if (o.isBone) bone[o.name] = o
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; if (o.morphTargetDictionary) faces.push(o) }
  })
  const mixer = new THREE.AnimationMixer(her), poses = {}
  for (const c of riya.animations) { const a = poses[c.name] = mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'idle' ? 1 : 0) }
  const weights = Object.fromEntries(Object.keys(poses).map(k => [k, k === 'idle' ? 1 : 0]))

  // a soft shadow where she stands
  const c2 = document.createElement('canvas'); c2.width = c2.height = 128
  const g = c2.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(20,8,2,.75)'); gr.addColorStop(1, 'rgba(20,8,2,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c2), transparent: true, depthWrite: false, toneMapped: false }))
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.006; scene.add(shade)

  // hearts, made once and thrown again and again
  const sh = new THREE.Shape(); sh.moveTo(0, -0.5); sh.bezierCurveTo(-0.9, 0.05, -0.5, 0.75, 0, 0.35); sh.bezierCurveTo(0.5, 0.75, 0.9, 0.05, 0, -0.5)
  const heart = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 10 })
  const hearts = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(heart, new THREE.MeshStandardMaterial({ color: '#e0383f', roughness: 0.35, emissive: '#7a0d14' })); m.visible = false; scene.add(m); return { m, t: 9 } })

  const s = { pose: 'idle', mood: 'sweet', amount: 1, level: 0, depth: 0, sink: 0, shake: 0, away: 0, blink: 1, throwing: 0 }
  const now = Object.fromEntries([...MOODS, 'open', 'ee', 'oo', 'blink'].map(k => [k, 0]))
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = V(), w = V(), fwd = V()
  const rest = {}; for (const n of ['head', 'eyeL', 'eyeR']) if (bone[n]) rest[n] = bone[n].getWorldQuaternion(new THREE.Quaternion()).invert()

  const clean = Object.values(bone).map(b => [b, b.quaternion.clone()])
  function turn(b, world) { // turns a bone about the axes of the room
    b.parent.getWorldQuaternion(q2)
    b.quaternion.premultiply(q2.clone().invert().multiply(world).multiply(q2))
    b.updateWorldMatrix(false, true)
  }
  function aim(b, target, share, most) { // turns a bone towards a point, a share of the way and never too far
    b.getWorldQuaternion(q); q.multiply(rest[b.name]); fwd.set(0, 0, 1).applyQuaternion(q)
    b.getWorldPosition(v); w.copy(target).sub(v).normalize()
    q.setFromUnitVectors(fwd, w); const a = 2 * Math.acos(clamp(q.w, -1, 1))
    turn(b, new THREE.Quaternion().slerp(q, a < 1e-4 ? 0 : Math.min(share, most / a)))
  }

  let wide = false, small = 1 // small: how much further away she is drawn, so that the words never cover her face
  function size() {
    const W = canvas.clientWidth, H = canvas.clientHeight
    renderer.setSize(W, H, false); camera.aspect = W / H; wide = W > H
    if (wide) camera.setViewOffset(W, H, W * 0.17, H * 0.1, W, H); else {
      const free = clamp(H - 440, 190, H * 0.475); small = H * 0.475 / free // the space above the words
      camera.setViewOffset(W, H, 0, H / 2 - 40 - free * 0.46, W, H)
    }
    if (wide) small = 1
  }
  addEventListener('resize', size)

  // five ways to draw the same picture, from a new phone down to a computer without a graphics chip
  const TIERS = [{ dpr: 2, shadow: true, gap: 14 }, { dpr: 1.5, shadow: true, gap: 14 }, { dpr: 1.15, shadow: false, gap: 14 }, { dpr: 0.8, shadow: false, gap: 33 }, { dpr: 0.4, shadow: false, gap: 100 }]
  let tier = -1
  function setTier(n) { n = Math.min(n, TIERS.length - 1); if (n === tier) return; tier = n; renderer.setPixelRatio(Math.min(devicePixelRatio, TIERS[n].dpr)); key.castShadow = TIERS[n].shadow; size() }
  const chip = renderer.getContext().getExtension('WEBGL_debug_renderer_info'), name = chip ? renderer.getContext().getParameter(chip.UNMASKED_RENDERER_WEBGL) : ''
  const best = /swiftshader|llvmpipe|software|basic render/i.test(name) ? 4 : navigator.deviceMemory < 4 ? 1 : 0
  setTier(4) // the light way first; run() finds out how much more this device can do

  const clock = new THREE.Clock(); let time = 0, nextBlink = 2, syl = 0, gx = 0, gy = 0, gazeAt = 0
  let look = null
  const swing = { x: 0, v: 0, last: 0 }
  function frame(dt, skip) {
    time += dt
    // how deep: every metre counts at the start, the last ones less, so her face stays in sight
    s.sink = damp(s.sink, 6.1 * (1 - Math.exp(-s.depth / 9)), s.depth > s.sink ? 3.2 : 2, dt)
    s.shake = Math.max(0, s.shake - dt * 1.6)
    const far = clamp(s.sink / 5, 0, 1), k = s.shake * s.shake * 0.05
    camera.position.set(Math.sin(time * 0.31) * 0.02 + Math.sin(time * 61) * k, 1.45 - s.sink + Math.sin(time * 0.43) * 0.012 + Math.sin(time * 53) * k, 2)
    // her head keeps its place in the picture; the further down, the narrower the lens, so her face stays readable
    if (bone.head) { bone.head.getWorldPosition(v); v.y += 0.09 } else v.set(0, 1.5, 0)
    if (!look) look = v.clone(); look.x = damp(look.x, v.x * 0.5, 4, dt); look.y = damp(look.y, v.y, 7, dt); look.z = damp(look.z, v.z, 7, dt)
    camera.fov = 2 * THREE.MathUtils.RAD2DEG * Math.atan(small * THREE.MathUtils.lerp(wide ? 0.62 : 0.78, wide ? 0.8 : 0.92, far) / camera.position.distanceTo(look))
    camera.lookAt(look); camera.updateProjectionMatrix()
    if (slab) { slab.position.y = -s.sink; slab.rotation.z = Math.sin(time * 40) * k * 0.6 }
    if (fan) fan.rotation.y -= dt * 2.4

    // from inside the hole she kneels at the edge; the floor hides that the model only sinks
    const kneel = THREE.MathUtils.smoothstep(s.sink, 1.5, 2.6)
    her.position.set(0, -0.6 * kneel, damp(her.position.z, s.sink > 1 ? 0.24 : 0, 3, dt)); shade.position.z = her.position.z; shade.visible = kneel === 0
    const pose = s.throwing > 0.45 ? 'wind' : s.throwing > 0 ? 'throw' : s.sink > 1.1 ? 'lean' : s.pose
    s.throwing = Math.max(0, s.throwing - dt)
    let sum = 0
    for (const n in weights) { weights[n] = damp(weights[n], n === pose ? 1 : 0, s.throwing ? 14 : 5.5, dt); sum += weights[n] }
    for (const n in weights) poses[n].setEffectiveWeight(weights[n] / sum)
    for (const [b, r] of clean) b.quaternion.copy(r) // the mixer only writes what changed, so our own turns are taken back first
    mixer.update(dt)
    for (const [b, r] of clean) r.copy(b.quaternion)

    // breath, weight from foot to foot, the nod of a word
    const br = Math.sin(time * 1.7), sway = Math.sin(time * 0.55)
    if (bone.spine2) turn(bone.spine2, q.setFromEuler(new THREE.Euler(br * 0.012, sway * 0.03, sway * 0.012)).clone())
    if (time > gazeAt) { gazeAt = time + 1.2 + Math.random() * 2.6; const off = Math.random() < 0.3; gx = off ? (Math.random() - 0.5) * 0.5 : 0; gy = off ? Math.random() * 0.12 : 0 }
    const eye = V(camera.position.x + gx + s.away, camera.position.y + gy, camera.position.z)
    if (bone.neck && rest.head) { aim(bone.head, eye, 0.62 + far * 0.3, 0.7 + far * 0.35); turn(bone.head, q.setFromEuler(new THREE.Euler(s.level * 0.07 - 0.02, Math.sin(time * 0.8) * 0.03, Math.sin(time * 0.63) * 0.035 + (s.mood === 'doubt' ? 0.09 : 0))).clone()) }
    for (const n of ['eyeL', 'eyeR']) if (bone[n]) aim(bone[n], eye, 1, 0.42)

    // the braid and the jhumkas follow late
    bone.head?.getWorldPosition(v); const vel = (v.x - swing.last) / Math.max(dt, 1e-3); swing.last = v.x
    swing.v += (-swing.x * 38 - swing.v * 4 - clamp(vel, -2, 2) * 9 + Math.sin(time * 1.1) * 0.25) * dt; swing.x += swing.v * dt
    if (bone.braid2) turn(bone.braid2, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.3 * weights.lean / sum)) // clear of the sleeve
    for (let i = 2; i < 6; i++) if (bone['braid' + i]) turn(bone['braid' + i], new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), clamp(swing.x * 0.35, -0.2, 0.2)))
    for (const n of ['jhumkaL', 'jhumkaR']) if (bone[n]) turn(bone[n], new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), clamp(swing.x * 1.6 + s.level * 0.12 * Math.sin(time * 13), -0.6, 0.6)))

    // face
    if (time > nextBlink) { s.blink = 0; nextBlink = time + 2 + Math.random() * 3.5 }
    s.blink = Math.min(1, s.blink + dt * 6.5)
    const lid = Math.sin(Math.min(1, s.blink) * Math.PI), down = clamp((1.2 - camera.position.y) * 0.05, 0, 0.12)
    if (s.level > 0.05) syl += dt * 9
    const o = 0.5 + 0.5 * Math.sin(syl), e = 0.5 + 0.5 * Math.sin(syl * 0.63 + 1)
    const want = { open: s.level * (0.45 + 0.55 * o), ee: s.level * 0.7 * e, oo: s.level * 0.8 * (1 - o) * (1 - e), blink: Math.max(lid, down) }
    for (const m of MOODS) want[m] = m === s.mood ? s.amount * (m === 'ice' ? 1 - 0.55 * far : 1) * (m === 'laugh' ? 1 : 1 - s.level * 0.25) : 0
    for (const n in now) now[n] = n === 'blink' ? want[n] : damp(now[n], want[n], MOODS.includes(n) ? 9 : 24, dt)
    for (const f of faces) for (const n in now) { const i = f.morphTargetDictionary[n]; if (i !== undefined) f.morphTargetInfluences[i] = now[n] }

    for (const h of hearts) if (h.t < 2.4) {
      h.t += dt; const a = Math.max(0, h.t)
      h.m.visible = h.t > 0 && h.t < 2.4
      h.m.position.set(h.x + Math.sin(a * 3 + h.r) * 0.06, h.y + a * h.up, h.z); h.m.rotation.set(0.1, Math.sin(a * 2 + h.r) * 0.7, h.r * 0.12); h.m.scale.setScalar(h.s * Math.min(1, a * 6) * Math.min(1, (2.4 - a) * 2))
    } else h.m.visible = false
    if (fly) {
      fly.t += dt; const a = fly.t / 0.42
      cushion.visible = a > 0 && a < 1.9
      if (a > 0 && a <= 1) { bone.handR.getWorldPosition(v); if (!fly.from) fly.from = v.clone(); cushion.position.lerpVectors(fly.from, w.copy(camera.position).add(V(0, -0.03, -0.32)), a); cushion.position.y += Math.sin(a * Math.PI) * 0.12; cushion.rotation.set(a * 7, a * 3, a * 2) }
      else if (a > 1) { if (!fly.hit) { fly.hit = true; s.shake = 1; fly.done?.() } cushion.position.y -= dt * 2.6; cushion.rotation.x += dt * 2 }
      if (a > 1.9) fly = null
    }
    if (!skip) renderer.render(scene, camera)
  }
  let fly = null

  return {
    s, frame, camera, scene, renderer, her, bone,
    get tier() { return tier }, set tier(n) { setTier(n) },
    run() { // At most one or two pictures wait to be finished, so a tap never stands behind a queue of them. The time between pictures picks the way to draw.
      const gl = renderer.getContext(), sent = []; let last = 0, due = 0, skip = 3, seen = [], asked = true, ready
      const settled = new Promise(ok => { ready = ok; setTimeout(ok, 6000) })
      const judge = gap => {
        if (skip-- > 0) return // the first pictures of a way are slow for everybody
        const sum = seen.push(gap) && seen.reduce((a, b) => a + b)
        if (!asked) ready()
        if (asked ? seen.length < 7 && sum < 2500 : seen.length < 5 || sum < 700) return
        const usual = seen.sort((a, b) => a - b)[seen.length >> 1]; seen = [] // the middle one: a single hiccup says nothing
        const next = asked ? (usual > 110 ? 4 : usual > 60 ? 3 : usual > 38 ? 2 : best) : usual > Math.max(40, TIERS[tier].gap * 1.4) ? tier + (usual > 120 ? 4 : usual > 60 ? 2 : 1) : tier
        asked = false; if (Math.min(next, 4) !== tier) { skip = 3; setTier(next) }
      }
      renderer.setAnimationLoop(() => {
        const now = performance.now()
        while (sent.length && (gl.getSyncParameter(sent[0].sync, gl.SYNC_STATUS) === gl.SIGNALED || now - sent[0].at > 2000)) {
          const { sync, at } = sent.shift(); gl.deleteSync(sync)
          if (tier === 4 && !asked) due = Math.max(due, at + (now - at) * 2.5) // no graphics chip: leave the processor free in between
        }
        if (sent.length > (tier > 3 && !asked ? 0 : 1) || now < due) return
        judge(now - last)
        last = now; due = asked ? 0 : now + TIERS[tier].gap - 4
        frame(Math.min(clock.getDelta(), 0.1)); sent.push({ at: now, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }); gl.flush()
      })
      return settled
    },
    look(mood, pose, amount = 1) { if (MOODS.includes(mood)) s.mood = mood; if (poses[pose]) s.pose = pose; s.amount = amount },
    drop(depth) { s.depth = depth; s.shake = 1 },
    rise() { s.depth = 0 },
    hearts() { bone.head.getWorldPosition(v); for (const [i, h] of hearts.entries()) Object.assign(h, { t: -Math.random() * 0.5, x: v.x + (Math.random() - 0.5) * 0.9, y: v.y - 0.35 + Math.random() * 0.3, z: v.z + 0.12 + Math.random() * 0.4, up: 0.25 + Math.random() * 0.3, s: 0.05 + Math.random() * 0.06, r: i }) },
    pillow(done) { if (!cushion) return done?.(); s.throwing = 0.85; fly = { t: -0.42, done } },
  }
}
