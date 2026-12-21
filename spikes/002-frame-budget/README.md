# Spike 002 — frame-budget

Given the 8s 1080p MP4, when extracted at different fps/resolution/quality, then scrub smoothness and total MB stay within budget without visible quality loss.

| Set | Extraction | Frames | Total | Avg/frame | Scroll/frame @320vh |
|---|---|---|---|---|---|
| A | 15fps, 1280w, webp q68 | 120 | 4.8 MB | 41 KB | 2.7vh |
| B | 24fps, 1920w, webp q72 | 192 | 13.56 MB | 72 KB | 1.7vh |
| C | 18fps, 1600w, webp q70 | 144 | 7.8 MB | 55 KB | 2.2vh |

Current production sequence for reference: 143f @1920w = 10.37 MB.

Visual comparison at t=6s (cmp-A/B/C-*.jpg, downscaled to 720w): indistinguishable at that size; in the spike-001 1440x900 screenshots set A already looked sharp because the source footage is soft/dark AI-generated imagery. Set B's extra 5.8MB over C buys texture detail only on hi-DPI large viewports.

## Verdict: VALIDATED

### Recommendation for the real build
- Winner **C**: 144 frames @18fps, 1600w, libwebp q70 (~7.8MB). Balanced smoothness (2.2vh/frame), near-native resolution for 1440px viewports, and it's 2.6MB lighter than today's sequence. Final stepping judgment happens in the F5 Playwright slow-scroll gate on the real page.
- Mobile poster: portrait crop from the final frame of the 24fps master, not from C.
