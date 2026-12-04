# Portfolio

3D scroll-driven space-journey portfolio. See `docs/PLAN.md` (plan) and `docs/SPEC.md` (build spec for stops 1 to 4).

```
npm install
npm run dev      # http://localhost:5173, add ?debug for az/el sliders
npm run build
```

Stop 1 (Earth, antenna) is built. Models are loaded from `public/models/` (gitignored, never commit CAD).
Camera tour positions and part anchors are in `src/config.js`.
