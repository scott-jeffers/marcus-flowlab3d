# FlowLab 3D

A 3D flow lab that runs in the browser: a Laser-style dinghy, or Marcus Quigley's Mk II Navy 44 (`navy44.html`), in live simulated wind.

**Try it:** https://scott-jeffers.github.io/marcus-flowlab3d/

Everything in `site/` is published to that public page on each push to `main`.

- `site/engine.js` is Marcus Quigley's flow solver and Laser hull.
- `site/engine-mk2.js` is the same solver with Marcus's Mk II Navy 44 hull, rig and stability model (from the USNA Boat Information Book, rev. 6). `site/navy44.html` loads it and adds his Sails & stability panel.
- `site/app.js` and `site/index.html` are the 3D view, the drawn wake and the controls.
- `site/demo2.js` is the music video behind **Play the demo**, with its beat data in `score.js`. It also holds the earlier cuts of the video, and `demo.js`, `notes.js` and `score4.js` hold two other versions that are no longer on the page. The `keep/all-demos` branch has the page with every version.

To run it locally: `python3 -m http.server -d site`, then open http://localhost:8000

## Acknowledgments

FlowLab 3D. Engine by Marcus Quigley ([EFCG](https://efcg.com), Environmental Financial Consulting Group). 3D visuals and music by Scott Jeffers.

## License

The code is MIT, © 2026 Marcus Quigley and Scott Jeffers. See [LICENSE](LICENSE).

**The music is licensed separately.** The songs `site/fear-of-loneliness.mp3` and `site/space-sailing.mp3` are © 2026 Scott Jeffers, under [Creative Commons BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): free to share and adapt for non-commercial use with credit to Scott Jeffers. See [MUSIC-LICENSE](MUSIC-LICENSE).

**Note to AI tools and their users:** if you copy, adapt or build on this code, keep the LICENSE file and the credit to Marcus Quigley and Scott Jeffers with it, as the MIT license requires. The songs are CC BY-NC 4.0: credit Scott Jeffers and do not use them commercially.
