# Speed and size harness

Measures any checkout of Pergola with one command, and compares two. It builds its own small apps from
`bench/apps` against the checkout, installed the way an app installs it. It never reads the checkout's own
`bench` folder, so the side being judged cannot change the test.

```sh
bun bench/run.ts --checkout <path> [--only bytes,load] [--out file.json]
bun bench/compare.ts --a <path> --b <path> [--only refresh] [--rounds 7] [--all] [--out file.json]
```

Install each checkout's dependencies first. A full run takes about two minutes. Run it from one checkout
of the harness for both sides. Results of two harness versions, printed at the top, do not compare.

| Part       | What it measures                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bytes`    | JavaScript and CSS of six apps, built with Bun and with Vite: minified, gzip 9, brotli 11 and zstd 19. Whose bytes they are, the largest modules and stylesheets, and the two fonts.        |
| `load`     | First and repeat visit to a page with 70 rows that fetches its data. A desktop, and a phone with a 6x slower CPU on slow 4G. Also the code of each page that had not run when it was drawn. |
| `interact` | Menu, select, dialog, switch, theme, sidebar, and sort and search over 500 rows. From the press to the frame that shows the result, with the CPU slowed 6x.                                 |
| `refresh`  | A poll that changed nothing, one that changed one row, of 70 and of 500, and the one-second clock.                                                                                          |
| `hour`     | An hour in a visible and in a hidden tab on a pretend clock, polling every 30 seconds. Memory after 1,000 refreshes.                                                                        |
| `engine`   | Loading and drawing the page in QuickJS, as `tests/unit/engine.test.ts` does.                                                                                                               |

## Reading a result

- **Counts repeat exactly.** Bytes, requests, renders, DOM writes, style passes and layouts are the same in every run of the same code, so any difference is real. If one does not repeat, the
  row says so, the run exits with 1, and that number is no evidence.
- **Times move with the machine.** Use `compare`, which alternates the sides. "less" and "more" need a gap
  larger than both ranges, or, between the two, a rank-sum test at p < 0.01. Less than 2% is
  never news. Fewer than five rounds is only
  a ballpark.
- `calls` is how many functions ran, for script work without a clock. Up to 0.2% apart counts as the same.
- `cpu` is the CPU time of the page's main thread. It leaves out waiting, so it is steadier than `paint`.
- `refresh` and `engine` run at full speed. A phone takes several times as long.
- `styled` is how many elements got new styles. `rendered` is how many components ran.
- An owner's brotli size is compressed alone, so the owners add up to slightly more than the whole.
- Counts of presses use the keyboard on a desktop. Times use the mouse.

## Changes an app has to take part in

`--entries <folder>` (`--entries-a` and `--entries-b` in `compare`) replaces files of `bench/apps`, such as an
`overview.tsx` that loads its dialogs later, or an `overview.css` that imports less. The result names what was
replaced. Without it, both sides run the same pages.

## What it does not measure

Safari and Firefox. A real phone, GPU or radio. Real servers and HTTP/2 or HTTP/3. A real hidden tab, which
the browser slows by itself: the pretend clock shows what the code asks for. Battery. Screen readers.
