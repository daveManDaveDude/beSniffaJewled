# Full 3D and hybrid jewels on the Sony BRAVIA 4K AE2

**Try Full 3D for the moving reflections across the entire board.** Hybrid gives the TV a little more time for busy effects. Both modes keep the 8.0.2 game rules, remote controls, 800 × 800 board, cached graphics, particle limits and reduced background work.

## Compare on the same board

Open **Home → Apps → Jewels 3D Test**. The label at the top left shows the current mode. The app opens in Full 3D each time.

1. With no jewel selected, move to the first column and press Left again.
2. From Hint, press Down three times and OK to open Settings.
3. Press Down once for **Jewel graphics**. Press Left or Right to switch between **Full 3D** and **Hybrid**, then press Back. The board and score stay in place.

The production game **beSinffaJewled** has its own save. Benchmarks use a separate storage origin within the test package and leave both play saves alone.

## Measurements on 20 December 2026

These measurements came from the PC-connected AE2 running Android TV 12 and WebView 159.0.8154.107. The system and WebGL both reported the ARM Mali-G57. The device used a 960 × 540 CSS viewport at scale factor 2. The earlier 60 fps result measured the jewel shader in isolation. This test includes live gameplay, animated effects, lighting, scoring and sound cues.

| Move and mode | Animation fps | Median fps | Window fps | Intervals over 50 ms | Mean duration |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary · Hybrid | 54.1 | 54.4 | 52.0 | 4 of 334 | 772 ms |
| Ordinary · Full 3D | 52.4 | 52.3 | 50.3 | 1 of 323 | 770 ms |
| Cascade · Hybrid | 48.5 | 49.8 | 47.5 | 20 of 1,066 | 2,746 ms |
| Cascade · Full 3D | 47.5 | 47.5 | 46.8 | 29 of 1,044 | 2,745 ms |

**Hybrid was slightly faster.** It led by 1.7 fps on ordinary matches and 1.0 fps on cascades. Full 3D cascade rates stayed in a narrow 47.1–48.3 fps range. Seven hybrid cascades ran at 48.5–50.4 fps. The eighth ran at 39.8 fps and lowered the average. Within cascades, 2.8% of Full 3D frame intervals and 1.9% of hybrid intervals exceeded 50 ms. This small sample covers the two opening moves on this TV. It cannot predict every board or power combination.

### What the renderers did

- **Full 3D** drew every visible board jewel as a faceted WebGL 2 mesh with four-sample antialiasing, including stationary and special jewels. Each trial checked for 64 meshes on the opening board. Every measured move peaked at 64 and used zero flat jewel draws. Fewer jewels are visible while pieces break and fall. The symbols, hints and score labels use a transparent 800 × 800 layer above the meshes.
- **Hybrid** used WebGL for selected, hinted and moving regular jewels. Other jewels used cached 2D artwork. Hybrid peaked at three simultaneous meshes during ordinary matches and 51 during cascades.
- Both modes used the same three-jewel match worth 30 points and the same 31 + 14 jewel cascade worth 860 points. The refills were seeded. The benchmark checked the score and chain length after every move. No WebGL context losses or missing Android frame reports occurred.

### How to interpret the rates

There were eight launches in two blocks, Hybrid / Full / Full / Hybrid, then Full / Hybrid / Hybrid / Full. Each launch discarded one warm-up of each move and measured two of each. All eight measured trials per mode per move are included.

Animation FPS is the total count of WebView animation intervals divided by total measured seconds. Timing starts at the first animation callback after the swap and ends when Hint becomes available again. Median FPS uses the eight individual trial rates. Window FPS counts Android rendered-frame reports during the corresponding logging intervals. Neither rate measures physical remote latency or panel refresh. Short matches are particularly sensitive to timing at the sample boundaries.

## Repeat the test

From the experiment checkout on the signing PC, build the independent test APK and check both controls and fallback in Chrome.

```powershell
. .\android\env.ps1
node build.cjs --android --lab
node tests/lab.cjs
$tv = Read-Host 'Authorised test TV serial including port'
adb.exe -s $tv shell getprop ro.product.model
```

Check that the displayed model is the intended TV. Allow the benchmark to take over the screen for about four minutes.

```powershell
adb.exe -s $tv install -r .\android\build\lab\Jewels-3D-Test.apk
.\android\lab\measure.ps1 -Device $tv -BothOrders
adb.exe disconnect $tv
```

The runner prints the comparison and writes per-launch logs in `android/build/lab`. The summary can also be regenerated with `node android/lab/summarize.cjs` followed by the path to the combined measurements text file. Turn off TV debugging when finished.

Lab version **8.0.2-lab.3** uses package `uk.co.davemandave.besinffajewled.tv.lab`. Its game HTML, prior to lab instrumentation, matched the original signed 8.0.2 APK byte for byte. The bedroom TV was not tested.

The signed test APK has SHA-256 `b54f10d747414a75a2daa78e1896fd0e7c9c4e21746dc204cfd942d33e924fe4`.
