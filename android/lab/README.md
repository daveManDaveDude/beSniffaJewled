# Jewels 3D Test on the Sony BRAVIA 4K AE2

This report covers the first lab build. See the [Full 3D and hybrid comparison](Full-3D-vs-Hybrid.md) for the 8.0.2 lab results and benchmark instructions. From 8.0.3 the lab instruments the main game's renderers. Use `-Modes baseline,hybrid,hybrid,baseline` to compare the current Canvas fallback with Hybrid.

**WebGL used the ARM Mali-G57.** The TV ran the original jewel shader at 60 fps in isolation, even with all 64 jewels moving. In the full game, the hybrid renderer added real 3D to selected and moving jewels at almost the same frame rate as 8.0.2. These results support trying the hybrid version for its appearance. They do not establish a speed advantage.

## Try the two versions

Open **Home → Apps → Jewels 3D Test**. In the current build, select **Settings → Jewel graphics → Hybrid**. Look for the **3D test · Hybrid** label in the upper left. Play with the normal Sony remote controls. From the top left of a fresh board, press Right four times, Down twice, OK, Down, OK. Watch the selected heart, the swap and the falling jewels. Normal play uses random refills.

The test has its own save. To return to the existing board, open **beSinffaJewled**. The test package ends in `.tv.lab`. The original ends in `.tv`. The automatic benchmarks run on a separate offline origin within the test package and never use either play save.

## Measured on 20 December 2026

The PC-connected AE2 ran Android TV 12 and Android System WebView 159.0.8154.107. Its 960 × 540 CSS viewport at scale factor 2 corresponds to 1920 × 1080 app output. Both renderers used an 800 × 800 board. The bedroom VH2 was not tested.

| Move | 8.0.2 animation fps | Hybrid animation fps | 8.0.2 window fps | Hybrid window fps |
| --- | ---: | ---: | ---: | ---: |
| Three jewels, 30 points | 55.5 | 54.8 | 54.5 | 53.3 |
| 31 then 14 jewels, 860 points | 49.8 | 49.9 | 49.0 | 48.8 |

| Move | 8.0.2 intervals over 50 ms | Hybrid intervals over 50 ms | 8.0.2 mean duration | Hybrid mean duration |
| --- | ---: | ---: | ---: | ---: |
| Three jewels | 0 of 167 | 2 of 169 | 0.753 s | 0.771 s |
| Two-wave cascade | 10 of 546 | 7 of 548 | 2.739 s | 2.748 s |

The hybrid used the original faceted WebGL meshes for eligible ordinary jewels during selection, hints, swaps and falls. It kept stationary tiles, special emblems, shadows and particle effects on Canvas. The cascade peaked at 51 live meshes in a frame. All measured moves produced the expected scores and chain lengths. No WebGL context losses or missing Android frame reports were recorded.

**How to read the numbers.** The lab used the same HTML as the signed 8.0.2 game before inserting test hooks. Both modes ran within the same test APK in separate launches, in the order Canvas, hybrid, hybrid, Canvas. Each launch warmed up with one of each move. Four timed repetitions per move and renderer remained. The script called the TV key handler, seeded the refill independently of visual particles, and measured from the first animation callback after the swap until Hint was enabled. FPS is the total count divided by total elapsed seconds. Variation between trials was larger than the difference in averages.

Animation FPS counts WebView animation intervals. Window FPS counts Android [rendered-frame reports](https://developer.android.com/reference/android/view/Window.OnFrameMetricsAvailableListener) over the corresponding logging interval. This second check includes the Android window and can differ slightly at the sample boundaries. Neither measures physical remote latency or the panel’s refresh rate.

## Isolated WebGL check

The test ran the original WebGL 2 mesh and lighting code with four-sample antialiasing, without starting the game loop. The unmasked renderer was **ARM / Mali-G57**, matching the Android system GPU. The test checked an opaque pixel on a rendered jewel and checked for WebGL errors at each load. Each count ran twice for about 2.5 seconds per trial after 12 warm-up frames.

| Animated jewels | Run 1 | Run 2 | 95th percentile interval in each run |
| --- | ---: | ---: | ---: |
| 2 | 60.0 fps | 60.0 fps | 18 ms |
| 16 | 60.0 fps | 60.0 fps | 18 ms |
| 64 | 60.0 fps | 60.0 fps | 18 ms |

All six runs matched the Android window frame count, with no intervals over 50 ms. The tests reached the observed 60 fps ceiling. They do not show how much faster the GPU could go. WebView did not expose the WebGL timer-query extension. The [Android GPU duration](https://developer.android.com/reference/android/view/FrameMetrics#GPU_DURATION) in the logs describes the window frame and cannot isolate shader time. The original slowdown cannot be assigned to any one stage from these tests.

## Reproduce from the experiment branch

Use the configured signing PC and the repository root. The release command without `--lab` excludes the experiment. The script needs an already authorised target and only runs the installed test package. Allow the screen to be used for roughly two minutes.

```powershell
. .\android\env.ps1
node build.cjs --android --lab
node tests/lab.cjs
$tv = Read-Host 'Authorised ADB serial including port'
adb.exe -s $tv shell getprop ro.product.model
```

Check the intended model before installing. The test runner starts a fresh process for each mode and writes logs under `android/build/lab`.

```powershell
adb.exe -s $tv install -r .\android\build\lab\Jewels-3D-Test.apk
.\android\lab\measure.ps1 -Device $tv
adb.exe disconnect $tv
```

To run just the graphics check, pass `-Modes gpu` to the measurement script. Turn off TV debugging after testing. The normal launcher always opens manual play. The Chrome test checks D-pad play, save restoration, WebGL context loss and the fallback when WebGL 2 is unavailable.

### Tested file fingerprints

| File | SHA-256 |
| --- | --- |
| Original signed TV 8.0.2 | `7d6420ede185c664badb27cb5a0eaa7d044fdc7504b7d4823cf10894426185bc` |
| 8.0.2 game HTML before instrumentation | `1e3a790467526f3ad3371f29f4fb7237f53df93cb41ab7b53dd6284586fe2ea3` |
| Signed Jewels 3D Test | `e0bf5d68f5c42ab6f864fb995eda066350c324edfd12bfcc78bf6e9ccdff90b3` |
