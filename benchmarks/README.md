# UI performance

Run from the repository root with dependencies installed and Docker available.

```sh
npm run --silent bench > /tmp/manga-current.json
```

The command builds the production bundle, then runs [the benchmark](../scripts/bench.ts) in the same Playwright image as the browser tests. The container reads the checkout without writing to it and has no network access. The JSON includes the browser and Vue versions, the JavaScript byte count, and the SHA-256 digest of the JavaScript bundle. Keep the viewport, fixture, runtime versions and machine the same for comparisons. Run separately from the tests.

## Scenarios

- **Resize** measures one synthetic window resize in a 1280 × 800 viewport. An 800 × 360 container holds 1 to 100 primary buttons. The visible container is the control. Each row reports the median of five runs after a warm-up. The timer includes a Vue flush and a final layout read. Chromium supplies the layout count and time. The raw durations are in milliseconds. This measures the synchronous work for a fixed layout. Actual window resizing also involves painting and can trigger ResizeObserver.
- **Idle contexts** counts getContext calls on 100 idle back layers over 60 steps with one front effect.
- **Calendar** counts Vue updates and date formatting calls over 120 steps after clicking the already selected day. The initial render is excluded.
- **Rating** starts at five selected stars and reduces the value and maximum to three. It counts Vue updates over the fourth second and records whether the clock still has work.
- **Timer frames** counts animation frame requests by the shared clock during 30 real browser frames with only a 30-second timer pending. The timer remains scheduled even while rendering sleeps.
- **Cleanup** mounts and removes a button, date field, rating and tabs 120 times. Each batch of 20 ends with garbage collection and a sample of DOM nodes, JS event listeners and JS heap size. The heap includes browser and Vue caches. Small variations do not establish a leak.

Synthetic steps use the public clock at 1/60 second with seed 1. Compare operation counts first. Host load affects timing, especially for sub-millisecond samples.

## December 17, 2026

[Original measurements](before.json) used a55dcf1 with the local modal fixes. [Repeated baseline](before-repeat.json) ran the saved original bundle with the timer probe added. [After](after.json) used the same probes on the refactored build. The two baseline digests match.

The table uses the repeated baseline and the new build, measured consecutively without the test suite running. The initial 100-button median was 294.9 ms. Both baseline runs reported exactly 442 layouts.

| Buttons in one scroll box | Before (ms) | After (ms) | Layouts before → after |
| ---: | ---: | ---: | ---: |
| 1 | 0.3 | 0.3 | 4 → 2 |
| 10 | 2.4 | 0.5 | 42 → 4 |
| 30 | 28.7 | 0.9 | 136 → 4 |
| 60 | 65.5 | 2.1 | 272 → 4 |
| 100 | 178.6 | 2.4 | 442 → 4 |

Measuring the scroll box once and applying cuts together removed repeated layout work. The 100-button control without a scroll box took 0.8 ms before and 0.6 ms after, with zero layouts in both runs.

| Operation | Before | After |
| --- | ---: | ---: |
| Idle canvas context requests | 6,000 | 0 |
| Calendar Vue updates | 62 | 0 |
| Calendar date formatting calls | 2,666 | 0 |
| Rating Vue updates during the fourth second | 60 | 0 |
| Frame requests while waiting on a timer | 31 | 1 |
| DOM nodes after 120 cycles | 16 | 16 |
| JS listeners after 120 cycles | 0 | 0 |
| JS heap after 120 cycles (bytes) | 2,151,516 | 2,165,408 |
| Production JavaScript (bytes) | 70,545 | 72,071 |

The calendar still animates the picked day through a CSS variable. The rating clock reaches idle, and the long timer wakes the shared clock near its deadline. The production JavaScript grew by 1,526 bytes. These measurements cover the specific scenarios above. They do not predict frame rates on other hardware.
