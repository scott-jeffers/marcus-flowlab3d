# FlowLab 3D

A 3D flow lab that runs in the browser: a Laser-style dinghy in live simulated wind.

- `app/` is the open-water mockup. `engine.js` is Marcus Quigley's solver, unchanged; `app.js` is the new 3D view.
- `site/` is what GitHub Pages publishes. **Anything in it is public**, even while this repo is private. It holds only a placeholder for now.

To run the app locally: `python3 -m http.server -d app`, then open http://localhost:8000
