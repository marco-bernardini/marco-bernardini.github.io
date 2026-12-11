# Joyce animation

An original, editable SVG portrait drawn from the photographs in `/joyce/`:
silver face and ears, charcoal curly coat, long tapered muzzle, lean torso,
slender legs, upright tail, blue collar and blue Joyce tag. No photos are embedded
or copied into the distributable.

Open `widgets/joyce/index.html` through a local HTTP server for the interactive
preview (for example, `python -m http.server 8765 --bind 127.0.0.1` from the
repository root, then visit `http://127.0.0.1:8765/widgets/joyce/`). The existing
Quarto `widgets/` resource setting also copies it to `docs/` on site render.
This preview is separate from the homepage.

`joyce.svg` is self-contained, has a transparent background, and runs by default.
It can be used directly as `<img src="widgets/joyce/joyce.svg" alt="Joyce running">`.
For interactive control, inline the SVG or embed it in a same-origin `<object>`
and set its root element's `data-motion` to `idle`, `run`, `jump`, or `bow`.
Jump lasts 950 ms and bow lasts 1500 ms; the preview returns these to idle.
`data-paused="true"` freezes the current animation. The SVG itself respects
`prefers-reduced-motion`, even when embedded as an image.

The preview includes optional cursor following, alternating jump/play-bow click
reactions, touch targets, a pause button, a saved follow preference, and a still
portrait for reduced motion. The dog ignores pointer events, leaving underlying
links clickable. Animation and following pause when the page is hidden.

This is genuine vector artwork, not a GIF: it stays sharp at any size and its
individual limbs, ear, head, collar tag, body, and shadow remain editable.
