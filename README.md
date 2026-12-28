# Paper Orchestra

Turn a picture into two printable stencils. Explore halftone screens and registration shifts, then export the proof, separated plates and settings.

[Open Paper Orchestra](https://winterlabs.srv1165436.hstgr.cloud/paper-orchestra/) · [Watch the 28-second film](https://winterlabs.srv1165436.hstgr.cloud/paper-orchestra/watch.html) · [Read the project notes](projects/paper-orchestra/README.md)

[![Paper Orchestra film poster](projects/paper-orchestra/poster.jpg)](https://winterlabs.srv1165436.hstgr.cloud/paper-orchestra/watch.html)

Built for [InnovArt 2027](https://innovart2027.devpost.com/). OpenAI Codex developed the project and tests at Ayush Ojha’s request. See the [full credits and limitations](projects/paper-orchestra/README.md) for the methods, data and tools used.

## Run locally

Use Node.js 22 or newer and Python 3.12 from the repository root. The browser build uses Node's built-in modules.

```sh
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8090/paper-orchestra/). The server binds to loopback. The film streams from Winter Labs.

## Browser checks

In a Python virtual environment, run these commands after the build. The test starts its own server for desktop and mobile checks.

```sh
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/flows.py paper-orchestra
```

To test the hosted app and film playback, run `python test/flows.py paper-orchestra --url https://winterlabs.srv1165436.hstgr.cloud --video`.

## Source and film

The [application source](projects/paper-orchestra/) matches the [deployed project snapshot](https://github.com/ayushozha/winter-labs-2026/tree/316669e112c658cf459fb9ca6b36b2ff7d0d93c1/projects/paper-orchestra/) byte for byte. The per-project build and test runner are adapted for this repository.

The [Motion Studio composition](https://github.com/ayushozha/winter-labs-2026/tree/316669e112c658cf459fb9ca6b36b2ff7d0d93c1/motion/paper-orchestra) includes the creative brief and render checks. [Download the MP4](https://winterlabs.srv1165436.hstgr.cloud/films/paper-orchestra.mp4). The film’s SHA-256 digest is `d97a88d03f6576be538853ba92d5c4a5e00c7ebded824e1d3a7640c56cd8e8a7`.
