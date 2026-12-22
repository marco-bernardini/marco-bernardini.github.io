(() => {
  const cv = document.querySelector('#cv')
  const header = document.querySelector('#quarto-header')
  const timeline = cv.querySelector('.cv-timeline')
  const stops = cv.querySelector('#stops')
  const articles = [...cv.querySelectorAll('article')]
  const mobile = matchMedia('(max-width: 760px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const buttons = articles.map(article => {
    const {year, name, role} = article.dataset
    const title = article.querySelector('h3').textContent
    const button = document.createElement('button')
    button.className = 'stop'
    button.setAttribute('aria-label', [year, name, title].join(', '))
    button.setAttribute('aria-controls', article.id)
    button.innerHTML = '<span class="label"><b><span></span></b><small></small></span>'
    button.querySelector('b span').textContent = year
    button.querySelector('b').append(name)
    button.querySelector('small').textContent = role || title
    button.addEventListener('click', () => {
      // Quarto hides the navbar on downward scroll and restores it on the way up.
      const y = article.getBoundingClientRect().top
      const band = timelineOffset()
      const hideHeader = window.Headroom && y > band + header.offsetHeight
      const top = scrollY + y - band - (hideHeader ? 0 : header.offsetHeight)
      window.scrollTo({top, behavior: reduced.matches ? 'instant' : 'smooth'})
    })
    stops.append(button)
    return button
  })

  function timelineOffset() {
    return mobile.matches && getComputedStyle(timeline).position === 'sticky' ? timeline.offsetHeight : 0
  }

  let current = -1
  function update() {
    const top = Math.max(0, header.getBoundingClientRect().bottom) + timelineOffset()
    const threshold = top + (innerHeight - top) * .35
    let index = 0
    articles.forEach((article, i) => {
      if (article.getBoundingClientRect().top < threshold) index = i
    })
    if (index === current) return
    current = index
    buttons.forEach((button, i) => button.setAttribute('aria-current', i === index ? 'step' : 'false'))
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
    buttons.forEach((button, i) => {
      const point = selected.find(p => p.t === 1 - i / (buttons.length - 1))
      const [x, y] = position(point)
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

    // All paths start together. The longest one sets the shared drawing speed.
    const duration = 2000
    const lengths = paths.map(path => path.getTotalLength())
    const pixelsPerMs = Math.max(...lengths) / duration
    paths.forEach((path, i) => {
      const length = lengths[i]
      sequence.push(path.animate([
        {strokeDasharray: `${length}`, strokeDashoffset: length},
        {strokeDasharray: `${length}`, strokeDashoffset: 0}
      ], {duration: length / pixelsPerMs, easing: 'linear'}))
    })
    sequence.push(paths.at(-1).animate(
      [{stroke: '#d5d5d5', strokeWidth: .8}, {stroke: '#343a40', strokeWidth: 1.2}],
      {delay: duration, duration: 500, fill: 'backwards'}
    ))
    buttons.forEach((button, i) => {
      sequence.push(button.animate({opacity: [0, 1], visibility: ['hidden', 'visible']}, {
        delay: duration + 333 + (buttons.length - 1 - i) * 130,
        duration: 280, fill: 'backwards'
      }))
    })
  }

  reduced.addEventListener('change', finishReveal)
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
