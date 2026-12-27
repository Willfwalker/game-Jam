export const STEP = 1 / 240
export const RADIUS = 16
export const GRAVITY = 1650
const MAX_SPEED = 2550
const LIFT_DURATION = 0.15
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))

// Each point ends a slope. The opening bowls are fixed so the first release
// is repeatable. Profile widths below are in world units.
const hills = [
  { x: -600, y: 164 },
  { x: -196, y: -9 },
  { x: 202, y: 195 },
  { x: 594, y: 12 },
  { x: 1114, y: 179 },
  { x: 1475, y: -16 },
  // A short roller catches an early dive. A clean release clears it
  // and has a long downhill to land on before the first launch lip.
  { x: 1740, y: 158 },
  { x: 2030, y: 42 },
  { x: 3500, y: 205 },
  { x: 3870, y: -84, kicker: true },
]

// Alternate shallow rollers, tall short climbs, wide bowls and launch lips.
// Use the hill index so rendering farther ahead never changes the course.
const profiles = [
  { down: 570, up: 370, trough: 182, crest: 12 },
  { down: 405, up: 290, trough: 115, crest: 25 },
  { down: 510, up: 305, trough: 199, crest: -68 },
  { down: 650, up: 470, trough: 188, crest: -18 },
  { down: 550, up: 365, trough: 205, crest: -90, kicker: true },
]
const openingPoints = hills.length
function extendCourse() {
  const i = (hills.length - openingPoints) / 2
  const group = Math.floor(i / profiles.length)
  const slot = i % profiles.length
  const ordinary = profiles.length - 1
  const profile = profiles[slot === ordinary ? slot : (slot + group) % ordinary]
  const valley = {
    x: hills.at(-1).x + profile.down + 65 * Math.sin(i * 4.19),
    y: profile.trough + 15 * Math.cos(i * 2.13),
  }
  hills.push(valley, {
    x: valley.x + profile.up + 36 * Math.cos(i * 3.71),
    y: profile.crest + 16 * Math.sin(i * 1.35),
    kicker: profile.kicker,
  })
}

// Integrate a smoothstep slope at each end of a straight launch face.
// The short exit gives the lip a corner without a discontinuity in velocity.
function launchFace(t, height, width) {
  const entry = 0.52
  const exit = 0.13
  const rise = height / (1 - (entry + exit) / 2)
  const top = t > 1 - exit
  if (t >= entry && !top) {
    return { offset: rise * (t - entry / 2), slope: rise / width, bend: 0 }
  }
  const length = top ? exit : entry
  const u = (top ? 1 - t : t) / length
  const offset = rise * length * u ** 3 * (1 - u / 2)
  return {
    offset: top ? height - offset : offset,
    slope: (rise / width) * u * u * (3 - 2 * u),
    bend: ((top ? -1 : 1) * rise * 6 * u * (1 - u)) / (length * width * width),
  }
}

export function terrain(x) {
  while (hills.at(-1).x < x) extendCourse()
  let lo = 0,
    hi = hills.length - 1
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1
    if (hills[mid].x < x) lo = mid
    else hi = mid
  }
  const a = hills[lo],
    b = hills[hi]
  const width = b.x - a.x
  const progress = (x - a.x) / width
  if (b.kicker) {
    const { offset, slope, bend } = launchFace(progress, b.y - a.y, width)
    return { y: a.y + offset, slope, bend, progress, uphill: true, kicker: true, start: a.x, width }
  }
  const k = Math.PI / width
  const phase = Math.PI * progress
  const h = (b.y - a.y) / 2
  const cos = Math.cos(phase)
  return {
    y: a.y + h * (1 - cos),
    slope: h * k * Math.sin(phase),
    bend: h * k * k * cos,
    progress,
    uphill: h < 0,
    kicker: false,
  }
}

export function newRun() {
  return {
    x: 0,
    y: terrain(0).y,
    vx: 0,
    vy: 0,
    speed: 560,
    acceleration: 1,
    grounded: true,
    held: false,
    releaseBuffer: 0,
    lift: 0,
    liftStart: 0,
    fall: 0,
    chain: 0,
    score: 0,
    over: false,
    flight: 0,
    jumpStart: 0,
    jumpDistance: 0,
    gems: [],
    nextGroup: 0,
    time: 0,
    apex: 0,
  }
}

export function populate(run, end) {
  terrain(end + 1200)
  while (hills[run.nextGroup + 2].x < end) {
    const i = run.nextGroup + 2
    const valley = hills[i],
      crest = hills[i + 1]
    for (let j = 0; j < 5; j++) {
      const x = valley.x + (crest.x - valley.x) * (0.71 + j * 0.125)
      const y = i === 2 ? -115 + 119 * (1 - j / 4) ** 2 : crest.y - 65 - 68 * Math.cos(j * 0.65 - 2.3)
      run.gems.push({ x, y, j })
    }
    run.nextGroup += 2
  }
  while (run.gems.length && run.gems[0].x < run.x - 120) run.gems.shift()
}

function rampLift(speed, ramp) {
  const timing = Math.sin(Math.PI * ramp.progress)
  return speed * (0.1 + (ramp.kicker ? 0.66 : 0.33) * timing)
}

export function input(run, held) {
  if (held === run.held) return
  run.held = held
  // Keep a short early release through the bottom of the bowl.
  run.releaseBuffer = !held && run.grounded ? 0.32 : 0
  // A fast crest can lift the ball just before the player's release.
  // Allow one late push while it is still rising, with no velocity reset.
  if (!held && !run.grounded && run.lift === 0 && run.flight < 0.065 && run.vy < 0) {
    run.lift = rampLift(run.speed, terrain(run.jumpStart))
    run.liftStart = run.flight
    run.fall = 0
  }
}

const DIVE_ACCELERATION = 3400

function roll(r, dt, emit) {
  const ground = terrain(r.x)
  const sin = ground.slope / Math.hypot(1, ground.slope)
  // Pressing into the downhill builds speed quickly, then tapers as momentum builds.
  const pump = 1700 + 4200 * clamp((1500 - r.speed) / 600, 0, 1)
  const push = r.held ? (pump * Math.max(0, sin) + 300) * r.acceleration : -300
  const drag = 0.00011 * r.speed ** 2
  r.speed = clamp(r.speed + (1350 * sin + push - drag) * dt, 560, MAX_SPEED)
  r.x += (r.speed / Math.hypot(1, ground.slope)) * dt
  const next = terrain(r.x)
  r.y = next.y
  r.vx = r.speed / Math.hypot(1, next.slope)
  r.vy = next.slope * r.vx
  if (!next.uphill || next.progress < 0.5) return

  // In screen coordinates a convex crest bends down. Contact would require
  // the ramp to pull on the ball when its bend demands more than gravity
  // (plus any active dive) can supply. Let it leave along the tangent.
  const released = r.releaseBuffer > 0
  const gravity = GRAVITY + (r.held ? DIVE_ACCELERATION * r.acceleration : 0)
  if (!released && next.bend * r.vx ** 2 <= gravity) return

  // Leave the ramp at exactly the rolling velocity. The ramp's upward
  // push tapers off in flight so the trajectory has no corner at release.
  r.lift = released ? rampLift(r.speed, next) : 0
  r.liftStart = 0
  r.jumpStart = r.x
  r.jumpDistance = 0
  r.grounded = false
  r.apex = r.y
  r.releaseBuffer = r.flight = 0
  r.fall = r.held ? 1 : 0
  emit('launch')
}

function fly(r, dt, emit) {
  r.flight += dt
  r.fall = approach(r.fall, r.held ? 1 : 0, 17, dt)
  const liftAge = r.flight - r.liftStart
  const lift = ((2 * r.lift) / LIFT_DURATION) * Math.max(0, 1 - liftAge / LIFT_DURATION)
  // A timed release builds horizontal speed after the tangent takeoff.
  // Use the stored ramp speed, so steep launches still carry forward.
  const momentum = r.lift > 0 ? clamp((r.speed - 620) / 530, 0, 1) : 0
  const drive = clamp((liftAge - 0.08) / 0.24, 0, 1)
  const cruise = r.speed + Math.min(r.speed * 0.34, 550)
  r.vx = approach(r.vx, cruise, 7 * drive * momentum, dt)

  // Ease into a glide as the climb levels out. Pressing blends back
  // to full gravity plus the dive, without braking horizontal motion.
  const glideIn = clamp(1 + r.vy / 280, 0, 1)
  const dive = r.fall * r.acceleration
  const gravity = GRAVITY * (1 - 0.4 * glideIn * (1 - Math.min(1, dive)) * momentum)
  const previousVy = r.vy
  r.vy = Math.min(r.vy + (gravity + DIVE_ACCELERATION * dive - lift) * dt, 4200)
  r.x += r.vx * dt
  r.jumpDistance = r.x - r.jumpStart
  // Average the two velocities so a just-separated tangent does not
  // immediately sink back into the ramp on its first airborne frame.
  r.y += ((previousVy + r.vy) / 2) * dt
  r.apex = Math.min(r.apex, r.y)
  const ground = terrain(r.x)
  if (r.y < ground.y) return
  r.y = ground.y
  const norm = Math.hypot(1, ground.slope)
  const impact = (r.vy - r.vx * ground.slope) / norm
  const glide = (r.vx + r.vy * ground.slope) / norm
  // A crash needs both a hard blow and more speed into the uphill than
  // along it. Fade in the penalty from gentle rises to full uphill faces
  // so touching the bottom of a bowl stays safe, even on a fast dive.
  const uphill = clamp((-ground.slope - 0.15) / 0.1, 0, 1)
  if (impact * uphill > Math.max(1170, glide)) {
    r.over = true
    const angle = Math.atan2(impact, glide) * (180 / Math.PI)
    emit('crash', { impact, glide, angle, slope: ground.slope })
    return
  }
  // Judge the angle of approach, so a faster version of the same landing
  // still earns the speed boost. A rough landing sheds forward speed.
  const smooth = r.flight > 0.18 && ground.slope > 0.04 && glide > impact * 0.46
  r.grounded = true
  if (r.lift === 0) {
    // Carry the velocity along the landing face without a boost or multiplier.
    r.speed = clamp(glide, 570, MAX_SPEED)
    r.chain = 0
    return
  }
  r.chain = smooth ? Math.min(8, r.chain + 1) : 0
  const carry = smooth
    ? r.speed + 240 + clamp((glide - r.speed) * 0.12, 0, 80)
    : clamp(glide, r.speed * 0.58, r.speed * 0.94)
  r.speed = clamp(carry, 570, MAX_SPEED)
  if (r.flight > 0.18) {
    const points = Math.ceil(Math.max(0, -r.apex) / 5 + r.flight * 8) * (1 + r.chain)
    r.score += points
    emit(smooth ? 'smooth' : 'land', points)
  }
}

export function step(r, emit = () => {}) {
  if (r.over) return
  r.time += STEP
  r.releaseBuffer = Math.max(0, r.releaseBuffer - STEP)
  if (r.grounded) roll(r, STEP, emit)
  else fly(r, STEP, emit)
  if (r.over) return
  for (const gem of r.gems) {
    if (gem.x > r.x + 32) break
    if (!gem.taken && (r.x - gem.x) ** 2 + (r.y - gem.y) ** 2 < 32 ** 2) {
      gem.taken = true
      if (!r.grounded && r.lift > 0) r.score += 5
      emit('gem', gem)
    }
  }
}
