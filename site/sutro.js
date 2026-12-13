const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d')
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23',
})
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const scene = document.querySelector('.scene')
const tower = document.querySelector('#tower')
const bus = document.querySelector('#bus')
const sign = document.querySelector('output')
const board = document.querySelector('h1 button')
const destinations = [
  '49 VAN NESS', '14 MISSION', '33 ASHBURY', '48 QUINTARA', '24 DIVISADERO', 'OUT OF SVC',
]

board.onclick = () => {
  if (board.classList.contains('destination')) return
  const label = board.querySelector('span')
  const name = label.textContent
  let index = 0
  board.classList.remove('returning')
  board.classList.add('destination')
  label.textContent = destinations[index]
  const cycle = setInterval(() => {
    index++
    label.textContent = destinations[index] ?? name
    if (index === destinations.length) {
      clearInterval(cycle)
      board.classList.replace('destination', 'returning')
    }
  }, 750)
}

// Each sheet contains the landscape followed by ten frames of rotating wheels.
const sheet = new Image()
const busWidth = 120
const busHeight = 44
const wireHeight = 53
const frames = 10
const speed = 22 // native pixels per second
const route = canvas.width + busWidth
const center = (canvas.width - busWidth) / 2
const brakingTime = 600
const dwellTime = 2800
const doorOffsets = [34, 70, 102]
const doorWidth = 6
const brakingDistance = speed * (brakingTime / 1000) / 2
const fogDuration = 2
let position = center
let stopRequested = false
let brakeUntil = null
let owl = false
let fog = 0
let fogTarget = 0
let night = false

function updateSign() {
  const message = stopRequested ? 'STOP REQUESTED' : owl ? 'OWL SERVICE' : ''
  if (sign.value !== message) sign.value = message
}

bus.onclick = () => {
  if (stopRequested) return
  stopRequested = true
  updateSign()
  if (reducedMotion.matches) stopBus(0)
}

function stopBus(duration) {
  brakeUntil = performance.now() + duration
  if (!duration) draw()
  setTimeout(() => {
    stopRequested = false
    brakeUntil = null
    updateSign()
    draw()
  }, duration + dwellTime)
}

function advanceBus(now, dt, departure) {
  // If the last door has left the frame, stop on the way back in.
  const rearDoor = position + doorOffsets[0] + doorWidth
  const canStop = position >= -busWidth / 2 && rearDoor + brakingDistance < canvas.width
  if (stopRequested && brakeUntil === null && canStop) stopBus(brakingTime)
  if (now < departure) return
  const fraction = brakeUntil === null ? 1 : Math.max(0, (brakeUntil - now) / brakingTime)
  position += speed * fraction * dt
  if (position >= canvas.width) position -= route
}

tower.onclick = () => {
  fogTarget = 1 - fogTarget
  tower.setAttribute('aria-pressed', String(Boolean(fogTarget)))
  if (reducedMotion.matches) fog = fogTarget
  draw()
}

let keys = ''
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  keys = (keys + event.key.toLowerCase()).slice(-3)
  if (keys === 'fog') tower.click()
})

function drawFog(time) {
  // Stagger the pixel banks so the hills disappear before the tower.
  context.fillStyle = night ? '#818da5' : '#e2e8e5'
  context.globalAlpha = fog * .63
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < canvas.width; x += 3) {
      const phase = x / 24 - time * .4 + layer * 3
      const y = 95 - fog * (85 - 18 * layer) + 6 * Math.sin(phase) + 3 * Math.sin(phase * 2.5)
      context.fillRect(x, Math.round(y), 3, canvas.height)
    }
  }
  context.globalAlpha = fog
  context.fillStyle = '#ff4336'
  if (time % 2 < 1) context.fillRect(87, 6, 3, 3)
  context.globalAlpha = 1
}

function openDoors(x) {
  for (const offset of doorOffsets) {
    context.fillStyle = '#212b48'
    context.fillRect(x + offset, wireHeight + 20, doorWidth, 18)
    context.fillStyle = '#ffcd76'
    context.fillRect(x + offset + 1, wireHeight + 20, 4, 14)
    context.fillRect(x + offset, wireHeight + 36, doorWidth, 1)
  }
}

function draw() {
  if (!sheet.naturalWidth) return
  const x = Math.floor(position)
  const frameY = canvas.height + ((x + busWidth) % frames) * busHeight
  scene.style.setProperty('--bus-x', `${100 * x / canvas.width}%`)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(sheet, 0, 0)
  if (fog) drawFog(reducedMotion.matches ? 0 : performance.now() / 1000)
  context.drawImage(sheet, 0, frameY, busWidth, busHeight, x, wireHeight, busWidth, busHeight)
  if (brakeUntil !== null && (reducedMotion.matches || performance.now() >= brakeUntil)) openDoors(x)
  if (fog || owl) {
    context.fillStyle = '#fff1bf'
    context.fillRect(x + 116, wireHeight + 32, 4, 2)
  }
}

let timer
function animate() {
  clearInterval(timer)
  if (reducedMotion.matches) {
    position = center
    fog = fogTarget
    if (stopRequested && brakeUntil === null) stopBus(0)
  }
  draw()
  if (document.hidden || reducedMotion.matches) return

  let last = performance.now()
  const departure = last + 2000
  timer = setInterval(() => {
    const now = performance.now()
    // Don't jump across the screen after a suspended tab or a stalled frame.
    const dt = Math.min(now - last, 100) / 1000
    last = now
    advanceBus(now, dt, departure)
    const remaining = fogTarget - fog
    fog += Math.sign(remaining) * Math.min(dt / fogDuration, Math.abs(remaining))
    draw()
  }, 1000 / speed)
}

function updateLighting() {
  const hour = Number(clock.format(new Date()))
  night = hour < 7 || hour >= 18
  const owlService = hour >= 2 && hour < 5
  if (owl !== owlService) {
    owl = owlService
    draw()
  }
  updateSign()
  document.body.classList.toggle('night', night)
  const file = night ? 'night.png' : 'day.png'
  if (sheet.getAttribute('src') !== file) {
    clearInterval(timer)
    sheet.src = file
  }
}

sheet.onload = animate
reducedMotion.onchange = document.onvisibilitychange = () => {
  if (sheet.naturalWidth) animate()
}
updateLighting()
setInterval(updateLighting, 60_000)
