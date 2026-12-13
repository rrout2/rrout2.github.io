const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d')
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23',
})
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Each sheet contains the landscape followed by ten frames of rotating wheels.
const sheet = new Image()
const busWidth = 120
const busHeight = 44
const wireHeight = 53
const frames = 10
const speed = 22 // native pixels per second
const route = canvas.width + busWidth
const center = (canvas.width - busWidth) / 2
let timer
let distance = 0

function draw() {
  const x = (distance + center + busWidth) % route - busWidth
  const frameY = canvas.height + (distance % frames) * busHeight
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(sheet, 0, 0)
  context.drawImage(sheet, 0, frameY, busWidth, busHeight, x, wireHeight, busWidth, busHeight)
}

function animate() {
  clearInterval(timer)
  distance = 0
  draw()
  if (reducedMotion.matches || document.hidden) return

  const departure = performance.now() + 2000
  timer = setInterval(() => {
    distance = Math.max(0, Math.floor((performance.now() - departure) * speed / 1000))
    draw()
  }, 1000 / speed)
}

function updateLighting() {
  const hour = Number(clock.format(new Date()))
  const night = hour < 7 || hour >= 18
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
