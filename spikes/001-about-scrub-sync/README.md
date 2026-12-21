# Spike 001 — scrub-sync

Given a 320vh section with sticky stage (no GSAP pin), when scrolling forth and back, then the canvas frame index and beat texts are deterministic and in sync (same state at same scroll position in both directions).

Approach: standalone page, GSAP 3.12 from local node_modules, ScrollTrigger scrub 0.6 driving `{f: 0→119}` + beat tweens at timeline labels (hook 2, rabbit 16, focus 36, balance 56, activation 76, finale 89 of 100 units). Frames: ffmpeg `fps=15,scale=1280:-2` libwebp q68 from `assets/animAboutMe/Human_activating_AI_network_28d01321_1080p.mp4` into `frames/` (gitignored, regenerable). Canvas uses the same drawCover logic as production `ScrollSequence`.

## Verdict: VALIDATED

### What worked
- Playwright journey (1440x900): same scroll position = same frame + same beat visibility going forth and back (p0.25 -> frame 30 in both directions, beats identical). Deterministic: true.
- Frame mapping exact: p0 -> 0, p0.25 -> 30, p0.75 -> 89, p1 -> 119. Canvas non-blank at all stops (342-509 unique sampled colors).
- Visual sync confirmed by screenshots: hook (fractured rock + headline), activation (line burst behind face + workflow), finale (calm portrait + stack). Text legible over the gradient shade at every beat.
- Console: only favicon 404 (spike page has none); zero JS errors.

### What didn't / surprises
- beat0 is hidden at progress 0 (label at unit 2 + fade-in) — production must start the hook already visible at 0.
- drawCover centered leaves black bands on 16:10 viewports — production uses alignY="top" (existing AboutStack) which avoids the top band.
- Extraction used here (120f @15fps, 1280w, q68) totals 4.8MB vs current production sequence 10.37MB — feeds spike 002.

### Recommendation for the real build
- Adopt: tall section + CSS sticky stage + GSAP scrub timeline (no pin), labels per beat, bridge frame state into existing ScrollSequence canvas. Hook visible from progress 0.
