# World's Worst Alarm Clock: Wake the Cat

[![make.fun · u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)
[![rank](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/aangerk/alarm-cat-20261218/rank.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)
[![reward](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/aangerk/alarm-cat-20261218/reward.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)

One caption-free funny image: a hopeless alarm clock trying everything
to wake an impossibly sleepy orange cat. See the bounty:
https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3

## The entry

A tiny twin-bell alarm clock has given up on just ringing: it has seized
the corner of the blanket with both hands and is hauling with its whole
body — bells ringing, eyes squeezed shut, mouth wide open in a shout,
sweat flying, feet skidding backwards across the floor. The blanket
stretches taut in a long triangle… and goes nowhere, because the giant
orange cat it is trying to wake has one lazy paw pinning the blanket
down. The cat never opens its eyes: closed happy arcs, a tiny contented
mouth, sleep bubbles drifting up. Morning sun in the corner says it is
long past wake-up time. No text, letters or numerals anywhere in the
picture (the dial has tick dots only; the sleep bubbles are plain
circles).

## Why this gag

- **Reads at a glance:** the taut blanket is one long arrow from the
  straining clock to the cat's pinning paw — effort versus refusal in a
  single diagonal, no caption needed.
- **Exaggerated poses both ways:** the clock throws its whole body in
  (ringing bells with motion arcs, shouting face, flying sweat, skid
  dust at its slipping feet) while the cat is sunk as deep into sleep
  as a cat can be — and still winning with one paw.
- **Fresh take:** not the stock megaphone, not pushing the cat, not the
  bell-as-pillow. The tug-of-war over the blanket, lost to a single
  sleepy paw, is the joke — and the size mismatch (tiny clock, enormous
  loaf of a cat) sells how hopeless it is.
- **Uncluttered:** one bed, one blanket, two characters, a plain dawn
  wall. Strong silhouettes, nothing competing with the focal diagonal.

## The program (`main.ts`)

Draws the scene procedurally (signed-distance shapes, gradients,
seeded grain) and writes a 1024×1024 PNG to `/output/entry.png` (or
`$MAKEFUN_OUTPUT_DIR/entry.png` when that variable is set, for local
checks). Node standard library only (`node:fs`, `node:path`,
`node:zlib`), no network, no clock — fully deterministic. A built-in
self-check enforces the gate before writing: whole PNG, exactly
1024×1024, at most 1 MiB (1,048,576 bytes).

## Run

```sh
node main.ts   # writes /output/entry.png
```

## Tests

- Output is a 1024×1024 PNG inside the 1 MiB gate (byte count and
  sha256 recorded in `STATUS.md` in the working copy).
- Two local runs into separate temporary output directories produce
  byte-identical output (`cmp` clean).

## License

MIT — see LICENSE.
