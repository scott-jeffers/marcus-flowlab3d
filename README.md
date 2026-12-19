# FlowLab 3D

A 3D flow lab that runs in the browser: a Laser-style dinghy in live simulated wind.

**Try it:** https://scott-jeffers.github.io/marcus-flowlab3d/

Everything in `site/` is published to that public page on each push to `main`.

- `site/engine.js` is Marcus Quigley's flow solver and Laser hull, unchanged.
- `site/app.js` and `site/index.html` are the 3D view and controls.
- `site/demo.js` is the music video: one unbroken shot in which the sail plays the song into the wind. `notes.js` holds the pitches measured from `fear-of-loneliness.mp3`.
- `site/demo2.js` is the first music video, cut to the beat, with its data in `score.js`.

To run it locally: `python3 -m http.server -d site`, then open http://localhost:8000
