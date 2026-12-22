(() => {
  const cv = document.querySelector('#cv')
  const header = document.querySelector('#quarto-header')
  const timeline = cv.querySelector('.cv-timeline')
  const stops = cv.querySelector('#stops')
  const articles = [...cv.querySelectorAll('article')]
  const mobile = matchMedia('(max-width: 760px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const easing = 'cubic-bezier(.35, 0, .25, 1)'
  const marker = document.createElement('span')
  marker.className = 'traveller'
  marker.setAttribute('aria-hidden', 'true')
  stops.append(marker)
  const buttons = articles.map((article, i) => {
    const {year, name, role} = article.dataset
    const title = article.querySelector('h3').textContent
    const button = document.createElement('button')
    button.className = 'stop'
    button.setAttribute('aria-label', [year, name, title].join(', '))
    button.setAttribute('aria-controls', article.id)
    button.innerHTML = '<span class="connector"></span><span class="label"><b><span></span></b><small></small></span>'
    button.querySelector('b span').textContent = year
    button.querySelector('b').append(name)
    button.querySelector('small').textContent = role || title
    button.addEventListener('click', () => navigate(i))
    stops.append(button)
    return button
  })

  function timelineOffset() {
    return mobile.matches && getComputedStyle(timeline).position === 'sticky' ? timeline.offsetHeight : 0
  }

  let current = -1
  let scrollFrame = 0
  let travel
  let route = []
  const milestones = []

  function select(index, duration = 420) {
    if (index === current) return
    const previous = current
    current = index
    buttons[index].style.setProperty('--arrival', previous < 0 ? '0ms' : Math.round(duration * .7) + 'ms')
    buttons.forEach((button, i) => button.setAttribute('aria-current', i === index ? 'step' : 'false'))
    travel?.cancel()
    if (reduced.matches || previous < 0 || !route.length || !marker.animate) return

    // Follow the actual highlighted path, including its jumps, in either direction.
    const start = milestones[previous], end = milestones[index]
    const segment = route.slice(Math.min(start, end), Math.max(start, end) + 1)
    if (start > end) segment.reverse()
    const distance = route[end].length - route[start].length
    const frames = segment.map(({x, y, length}) => ({
      left: x + '%', top: y + '%', offset: (length - route[start].length) / distance,
      opacity: 1
    }))
    travel = marker.animate(frames, {duration, easing})
    const heading = articles[index].querySelectorAll('.cv-meta, h2, h3')
    heading.forEach((element, i) => {
      element.getAnimations().forEach(animation => animation.cancel())
      element.animate([
        {opacity: .6, transform: `translateY(${index > previous ? 8 : -8}px)`},
        {opacity: 1, transform: 'translateY(0)'}
      ], {delay: duration * .48 + i * 45, duration: 320, easing: 'ease-out', fill: 'backwards'})
    })
  }

  function update() {
    if (scrollFrame) return
    const top = Math.max(0, header.getBoundingClientRect().bottom) + timelineOffset()
    const threshold = top + (innerHeight - top) * .35
    let index = 0
    articles.forEach((article, i) => {
      if (article.getBoundingClientRect().top < threshold) index = i
    })
    select(index)
  }

  function interrupt() {
    if (!scrollFrame) return
    cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    travel?.cancel()
    update()
  }

  // Only a milestone click initiates a timed scroll. Native scrolling takes
  // over immediately on touch, wheel, keyboard or scrollbar input.
  function navigate(index) {
    finishReveal()
    cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    const y = articles[index].getBoundingClientRect().top
    const band = timelineOffset()
    const hideHeader = window.Headroom && y > band + header.offsetHeight
    const distance = y - band - (hideHeader ? 0 : header.offsetHeight)
    const origin = scrollY
    const duration = Math.min(1000, 420 + 160 * Math.abs(distance) / innerHeight)
    select(index, duration)
    if (reduced.matches || Math.abs(distance) < 2) {
      window.scrollTo({top: origin + distance, behavior: 'instant'})
      return
    }
    const start = performance.now()
    function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      const progress = (1 - Math.cos(Math.PI * t)) / 2
      window.scrollTo({top: origin + distance * progress, behavior: 'instant'})
      scrollFrame = t < 1 ? requestAnimationFrame(step) : 0
    }
    scrollFrame = requestAnimationFrame(step)
  }
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'resize']) {
    addEventListener(event, interrupt, {passive: true})
  }

  // Quarto's navbar height varies with the breakpoint and its collapsed menu.
  function measureHeader() {
    cv.style.setProperty('--head', header.offsetHeight + 'px')
    update()
  }
  new ResizeObserver(measureHeader).observe(header)
  addEventListener('scroll', update, {passive: true})
  addEventListener('resize', update)

  const plot = cv.querySelector('#plot')

  // Draw parameters once on page load and preserve them across layout changes.
  const tenths = (lo, hi) => (lo + Math.floor(Math.random() * (hi - lo + 1))) / 10
  const drift = (Math.random() < .5 ? -1 : 1) * tenths(2, 6)
  const volatility = tenths(8, 12)
  const size = tenths(2, 4)

  // Sample X(t) = μt + σW(t) + a J(t) on [0,1].
  // Time measures progress through the five chapters, not calendar years.
  // J is an independent rate-3 Poisson process with symmetric ±1 marks.
  function sample() {
    const uniform = () => 1 - Math.random()
    const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())
    const steps = 256
    const events = Array.from({length: steps + 1}, (_, i) => ({t: i / steps}))
    for (let t = -Math.log(uniform()) / 3; t < 1; t -= Math.log(uniform()) / 3) {
      events.push({t, jump: uniform() < .5 ? -1 : 1})
    }
    events.sort((a, b) => a.t - b.t)
    const points = []
    let w = 0, j = 0, last = 0
    for (const {t, jump} of events) {
      if (t > last) w += normal() * Math.sqrt(t - last)
      last = t
      if (jump) {
        points.push({t, w, j})
        j += jump
      }
      points.push({t, w, j})
    }
    return points
  }

  // Highlight the final independent sample without conditioning on its endpoint.
  const samples = Array.from({length: 11}, sample)
  const paths = samples.map(() => {
    const path = document.createElementNS(plot.namespaceURI, 'path')
    plot.append(path)
    return path
  })

  function draw() {
    const value = ({t, w, j}) => drift * t + volatility * w + size * j
    const values = samples.flatMap(points => points.map(value))
    const min = Math.min(-1.8, ...values)
    const max = Math.max(1.8, ...values)
    const small = mobile.matches
    function position(point) {
      const fraction = (value(point) - min) / (max - min)
      return small ? [10 + 80 * point.t, 44 - 37 * fraction]
                   : [5 + 90 * fraction, 91 - 82 * point.t]
    }
    // Match SVG units to CSS pixels so length includes the plot's aspect ratio.
    const {width, height} = plot.getBoundingClientRect()
    plot.setAttribute('viewBox', `0 0 ${width} ${height}`)
    samples.forEach((points, i) => {
      const coords = points.map(point => {
        const [x, y] = position(point)
        return [(x * width / 100).toFixed(2), (y * height / 100).toFixed(2)]
      })
      paths[i].setAttribute('d', 'M' + coords.join('L'))
    })
    const selected = samples.at(-1)
    let length = 0
    route = selected.map((point, i) => {
      const [x, y] = position(point)
      if (i) {
        const [px, py] = position(selected[i - 1])
        length += Math.hypot((x - px) * width, (y - py) * height) / 100
      }
      return {x, y, length}
    })
    buttons.forEach((button, i) => {
      milestones[i] = selected.findIndex(p => p.t === 1 - i / (buttons.length - 1))
      const {x, y} = route[milestones[i]]
      button.style.setProperty('--x', x + 'cqw')
      button.style.setProperty('--y', y + 'cqh')
    })
  }

  let sequence = []
  function finishReveal() {
    sequence.forEach(animation => animation.cancel())
    sequence = []
  }

  function reveal() {
    if (reduced.matches || !plot.animate) return

    // Sample one speed in each band, then shuffle so no path is favoured.
    // Normalise the finishing times to keep the total reveal predictable.
    const duration = 2000
    const lengths = paths.map(path => path.getTotalLength())
    const spread = .32
    const speeds = paths.map((_, i) => 1 - spread + 2 * spread * (i + Math.random()) / paths.length)
    const times = lengths.map(length => {
      const pick = Math.floor(Math.random() * speeds.length)
      return length / speeds.splice(pick, 1)[0]
    })
    const longest = Math.max(...times)
    paths.forEach((path, i) => {
      const length = lengths[i]
      sequence.push(path.animate([
        {strokeDasharray: `${length}`, strokeDashoffset: length},
        {strokeDasharray: `${length}`, strokeDashoffset: 0}
      ], {duration: duration * times[i] / longest, easing: 'linear'}))
    })
    sequence.push(paths.at(-1).animate(
      [{stroke: '#d5d5d5', strokeWidth: .8}, {stroke: '#343a40', strokeWidth: 1.2}],
      {delay: duration, duration: 500, fill: 'backwards'}
    ))
    buttons.forEach((button, i) => {
      const delay = duration + 250 + (buttons.length - 1 - i) * 140
      sequence.push(button.animate({opacity: [0, 1], visibility: ['hidden', 'visible']},
        {delay, duration: 220, fill: 'backwards'}))
      sequence.push(button.querySelector('.connector').animate({transform: ['scaleX(0)', 'scaleX(1)']},
        {delay, duration: 340, easing, fill: 'backwards'}))
      sequence.push(button.querySelector('.label').animate({
        opacity: [0, 1], translate: [mobile.matches ? '0 5px' : '8px 0', '0 0']
      }, {delay: delay + 90, duration: 320, easing, fill: 'backwards'}))
    })
  }

  reduced.addEventListener('change', () => {
    interrupt()
    finishReveal()
    cv.getAnimations({subtree: true}).forEach(animation => animation.cancel())
  })
  mobile.addEventListener('change', () => {
    finishReveal()
    draw()
    update()
  })
  stops.addEventListener('focusin', finishReveal)
  measureHeader()
  cv.classList.add('ready')
  // The web font and Quarto navbar can both change the plot's initial size.
  stops.hidden = true
  document.fonts.ready.then(() => {
    measureHeader()
    draw()
    reveal()
    stops.hidden = false
  })
})()
