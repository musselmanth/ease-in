# 3D figure trial

A trial of turnable 3D exercise figures. Nothing here is part of the live app.

- `body.py` turns the MakeHuman base body (CC0, from `makehumancommunity/mpfb2`) into a small clothed, jointed figure. It expects that repository's `base.obj`, `rig.game_engine.json` and `weights.game_engine.json`.
- `scene.js` poses and draws it with three.js. Each move is a function from depth to a pose, so the joints and timing can be checked.
- `page.py` builds one self-contained preview page. `shots.py`, `close.py` and `pg.py` take pictures of it.
