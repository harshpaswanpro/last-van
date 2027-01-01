// A shared fulfilment centre at dusk: eight aisles of racking, a packing bench and
// three dock doors with the vans waiting.
import * as T from 'three'
import { builder, S, steel, tex, canvas, blotch, concreteC } from './stage.js'

const AISLES = 8, DX = 3.5, BAYS = 7, DZ = 3.4

export function floor_() {
  const scene = new T.Scene(), room = new T.Group(), b = builder(room); scene.add(room)
  scene.fog = new T.FogExp2('#2c333c', .0072)
  const air = canvas(16, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h)
    k.addColorStop(0, '#222830'); k.addColorStop(.6, '#39424e'); k.addColorStop(1, '#55606c')
    g.fillStyle = k; g.fillRect(0, 0, w, h)
  })
  scene.background = tex(air); scene.background.mapping = T.EquirectangularReflectionMapping

  // ---- floor
  const slab = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#6d7379'; g.fillRect(0, 0, w, h)
    blotch(g, w, h, 34, '90,96,102', .3, 150); blotch(g, w, h, 20, '58,63,68', .25, 110)
    g.strokeStyle = 'rgba(40,44,48,.3)'; g.lineWidth = 3
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke() }
  })
  const gr = b.add(new T.PlaneGeometry(160, 160), S('#787e84', { map: tex(slab, 11, 11), roughness: .88 }), 0, 0, -6, room)
  gr.rotation.x = -Math.PI / 2
  // yellow aisle lines
  const lineM = new T.MeshBasicMaterial({ color: '#d8b43a' })
  for (let a = 0; a <= AISLES; a++) {
    const l = b.add(new T.PlaneGeometry(.12, BAYS * DZ + 6), lineM, (a - AISLES / 2) * DX, .012, -10 - BAYS * DZ / 2, room)
    l.rotation.x = -Math.PI / 2
  }

  // ---- racking
  const frameM = steel('#3f6e97', { roughness: .48 })
  const beamM = steel('#d07a2a', { roughness: .5 })
  const cartonG = new T.BoxGeometry(.88, .62, .78)
  const cartonM = S('#b79a6f', { roughness: .92 })
  const cartons = b.inst(cartonG, cartonM, AISLES * BAYS * 9, room)
  const dummy = new T.Object3D()
  let n = 0
  const faces = []
  for (let a = 0; a < AISLES; a++) {
    const x = (a - (AISLES - 1) / 2) * DX + DX / 2
    for (const side of [-1, 1]) {
      for (let s = 0; s <= BAYS; s++) {
        const z = -10 - s * DZ
        b.box(.12, 5.2, .12, frameM, x + side * 1.05, 2.6, z, room, .02)
      }
      for (let lv = 0; lv < 3; lv++) {
        b.box(.1, .12, BAYS * DZ, beamM, x + side * 1.05, .9 + lv * 1.5, -10 - (BAYS * DZ) / 2, room, .02)
      }
    }
    for (let s = 0; s < BAYS; s++) for (let lv = 0; lv < 3; lv++) for (const side of [-1, 1]) {
      if ((a + s + lv) % 4 === 3) continue
      dummy.position.set(x + side * 1.05, 1.28 + lv * 1.5, -10.4 - s * DZ - (lv % 2) * .9)
      dummy.rotation.y = ((a * 7 + s * 3 + lv) % 5 - 2) * .05
      dummy.updateMatrix(); cartons.setMatrixAt(n++, dummy.matrix)
    }
    faces.push(x)
  }
  cartons.count = n

  // ---- the packing bench along the front
  const bench = S('#5d666f', { roughness: .6 })
  const topM = steel('#9aa4ac', { roughness: .4 })
  const screens = []
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.5
    b.box(2.1, .9, 1.1, bench, x, .45, 1.6, room, .02)
    b.box(2.2, .07, 1.2, topM, x, .93, 1.6, room, .02)
    const sc = b.box(.62, .42, .04, new T.MeshBasicMaterial({ color: '#3ea9c8' }), x, 1.3, 1.15, room, .02)
    sc.rotation.x = -.25
    screens.push(sc)
    b.box(.5, .38, .5, S('#c8b38a', { roughness: .9 }), x + .62, 1.16, 1.75, room, .02)
  }

  // ---- three dock doors with the vans
  const wallM = S('#57616b', { roughness: .85 })
  b.box(.6, 8.5, 54, wallM, -20.5, 4.25, -8, room, .02)
  b.box(70, 9.5, .6, wallM, 0, 4.75, -38, room, .02)   // the dock wall, down the left side
  b.box(70, 8.5, .6, wallM, 0, 4.25, 8.5, room, .02)      // the wall behind the benches
  const docks = []
  for (let i = 0; i < 3; i++) {
    const z = -2 - i * 9.5
    b.box(.3, 5.0, 5.2, S('#39424b', { roughness: .8 }), -20.25, 2.5, z, room, .02)
    for (let k = 0; k < 9; k++) b.box(.12, .16, 5.0, steel('#8d969e'), -20.16, .5 + k * .55, z, room, .02)
    // the van outside, seen through the opening
    const body = b.box(5.6, 2.9, 4.2, S('#eceff2', { roughness: .55 }), -24.4, 1.75, z, room, .02)
    b.box(5.7, .9, 4.3, S('#2d6fa8', { roughness: .5 }), -24.4, .62, z, room, .02)
    const lamp = b.box(.12, .3, 4.9, new T.MeshBasicMaterial({ color: '#4a5560' }), -20.16, 5.4, z, room, .02)
    const plate = b.sheet(2.6, .8, 320, 100, -20.12, 6.2, z, Math.PI / 2, room, .95)
    docks.push({ body, lamp, plate, z })
  }

  // ---- the board over the bench
  const board = b.sheet(13, 5.4, 820, 340, -4, 7.6, -36, 0, room, .98)
  const tag = b.sheet(4.6, 2.0, 360, 160, 8, 6.9, -36, 0, room, .97)

  // ---- pickers: one marker per person, moving along the aisles
  const people = []
  const coatM = S('#e0a53c', { roughness: .8 })
  for (let i = 0; i < 22; i++) {
    const g = new T.Group(); g.position.set(0, 0, -12); room.add(g)
    b.cyl(.34, .26, 1.1, coatM, 0, .58, 0, g, 12)
    b.add(new T.SphereGeometry(.2, 14, 10), S('#caa183', { roughness: .85 }), 0, 1.36, 0, g)
    b.box(.72, .5, .9, S('#9aa4ac', { roughness: .6 }), 0, .34, .62, g, .02)   // trolley
    g.visible = false
    people.push({ g, aisle: i % AISLES, t: Math.random() })
  }

  // ---- lights
  room.add(new T.HemisphereLight('#cfe0f0', '#343b44', 1.25))
  b.spot('#fff6e2', 150, [-2, 12, 2], [-2, 1, -14], 1.0, .5, 1024, room, 1.2, 70)
  for (let i = -1; i <= 1; i++) b.point('#dcebff', 40, i * 11, 8.6, -14 - i * 6, 52, room)
  b.point('#cfe3ff', 30, -17, 6.5, -11, 34, room)
  b.point('#ffd9a0', 26, 0, 4.2, 4.5, 26, room)

  // ---- state
  const st = {
    rule: 'fifo', busy: 0, head: 'orders out today', big: 0, sub: '', note: '',
    vans: [0, 0, 0], hot: -1, go: false, t: 0, rate: .3, step: null, done: null,
  }

  function paint() {
    // people on the floor
    for (let i = 0; i < people.length; i++) {
      const on = i < st.busy
      people[i].g.visible = on
    }
    // the dock lamps: amber while loading, green once the van has gone
    for (let i = 0; i < 3; i++) {
      const v = st.vans[i] || 0
      docks[i].lamp.material.color.set(st.hot === i ? '#ffc24d' : (v > 0 ? '#57d98a' : '#4a5560'))
      docks[i].body.position.x = v > 0 && st.hot > i ? -31 : -24.4
      const g = docks[i].plate.g
      g.fillStyle = '#1d242b'; g.fillRect(0, 0, 320, 100)
      g.textAlign = 'left'
      g.fillStyle = '#7d8c99'; g.font = '600 20px sans-serif'
      g.fillText(['1:00 PM', '4:30 PM', '7:00 PM'][i], 16, 26)
      g.fillStyle = v > 0 ? '#9fe8bd' : '#5c6a76'; g.font = '700 46px sans-serif'
      g.fillText(v > 0 ? String(Math.round(v)) : '\u2014', 16, 72)
      docks[i].plate.up()
    }
    const g = board.g, W = 820, H = 340
    g.fillStyle = '#1b2228'; g.fillRect(0, 0, W, H)
    g.textAlign = 'left'
    g.fillStyle = '#74868f'; g.font = '600 26px sans-serif'
    g.fillText((st.head || '').toUpperCase(), 34, 48)
    g.fillStyle = '#ffc24d'; g.font = '700 112px sans-serif'
    g.fillText(st.big ? (st.pc ? st.big.toFixed(1) + '%' : String(Math.round(st.big))) : '\u2014', 30, 158)
    g.fillStyle = '#9fb0bb'; g.font = '500 30px sans-serif'
    g.fillText(st.sub || '', 32, 208)
    g.fillStyle = '#c3d2db'; g.font = '500 24px sans-serif'
    g.fillText(st.note || '', 32, 274)
    board.up()
    const q = tag.g
    q.fillStyle = '#1b2228'; q.fillRect(0, 0, 360, 160)
    q.textAlign = 'left'
    q.fillStyle = '#74868f'; q.font = '600 21px sans-serif'
    q.fillText('ON THE FLOOR', 20, 30)
    q.fillStyle = '#e9f1f6'; q.font = '700 58px sans-serif'
    q.fillText(String(st.busy), 20, 84)
    q.fillStyle = '#9fb0bb'; q.font = '500 22px sans-serif'
    q.fillText('pickers', 20, 126)
    tag.up()
  }
  const set = o => { Object.assign(st, o); paint() }
  set({})

  let t = 0
  const frame = (now, dt, calm) => {
    t += dt
    for (let i = 0; i < people.length; i++) {
      const p = people[i]
      if (!p.g.visible) continue
      p.t = (p.t + dt * (calm ? 0 : .11 + (i % 5) * .012)) % 1
      const x = (p.aisle - (AISLES - 1) / 2) * DX + DX / 2
      p.g.position.set(x, 0, -9 - p.t * (BAYS * DZ + 2))
    }
    for (let i = 0; i < screens.length; i++) {
      screens[i].material.color.setHSL(.54, .55, calm ? .45 : .38 + .14 * (1 + Math.sin(t * 1.7 + i)) / 2)
    }
    if (calm) return
    if (st.go) { const was = st.t; st.t = Math.min(1, st.t + dt * st.rate); if (st.t !== was) st.step?.(st.t); if (st.t >= 1) { st.go = false; st.done?.() } }
  }
  return { scene, room, live: true, set, frame }
}
