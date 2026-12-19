# FlowLab 3D

A 3D flow lab that runs in the browser: a Laser-style dinghy in live simulated wind.

**Try it:** https://scott-jeffers.github.io/marcus-flowlab3d/

Everything in `site/` is published to that public page on each push to `main`.

- `site/engine.js` is Marcus Quigley's flow solver and Laser hull, unchanged.
- `site/app.js` and `site/index.html` are the 3D view and controls.
- `site/demo.js` is the music video behind the Play the demo button: the shot list, space scenes and timing. `score.js` holds the beat data measured from `listless.mp3`.

To run it locally: `python3 -m http.server -d site`, then open http://localhost:8000
