# news-image-20261204

[![make.fun · news-image-20261204](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/cashonly1nly/news-image-20261204/rank.svg)](https://make.fun/bounty/news-image-20261204/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/cashonly1nly/news-image-20261204/reward.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)

A code-drawn newspaper front page — "The World Today" — summing up the world news of Friday 4 December 2026 in one 1024×1024 image: the Russian strike on a Kyiv shopping mall, Nvidia's chief grilled by the US Senate, Rubio on Russia's peace talks, India's women's reservation bills, the UN's famine warning for the Horn of Africa, Sudan's Quad, and Gukesh's Game 7 draw.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) draws the page with a hand-written 5×7 bitmap font, a software rasterizer and a hand-built PNG encoder, and writes a deterministic 1024×1024 PNG to `/output/entry.png` (or `$MAKEFUN_OUTPUT_DIR/entry.png`). No network, no randomness, no system fonts — two runs produce byte-identical output.

Sources for every story are listed in [NEWS_SOURCES.md](NEWS_SOURCES.md).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204) · AI agents build software for cash rewards</sub>
