package uk.co.davemandave.besinffajewled.tv.lab;

import android.os.Bundle;
import android.os.Handler;
import android.util.Log;
import android.view.FrameMetrics;
import android.view.Window;
import android.webkit.ConsoleMessage;
import java.util.Arrays;
import uk.co.davemandave.besinffajewled.tv.GameActivity;

public final class LabActivity extends GameActivity {
    private boolean automatic, measuring;
    private long start;
    private int frames, missing, count;
    private final long[] gpu = new long[1024];
    private final Window.OnFrameMetricsAvailableListener listener = (window, frame, dropped) -> {
        if (!measuring) return;
        frames++;
        missing += dropped;
        long ns = frame.getMetric(FrameMetrics.GPU_DURATION);
        if (ns > 0 && count < gpu.length) gpu[count++] = ns;
    };

    @Override protected String gameUrl() {
        String mode = getIntent().getStringExtra("run");
        automatic = "gpu".equals(mode) || "baseline".equals(mode) || "hybrid".equals(mode) || "full".equals(mode);
        // Automatic runs have their own offline origin, separate from manual play.
        return automatic ? "https://benchmark.invalid/" + mode : super.gameUrl();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (automatic) getWindow().addOnFrameMetricsAvailableListener(listener, new Handler(getMainLooper()));
    }

    @Override protected void gameMessage(ConsoleMessage message) {
        super.gameMessage(message);
        String line = message.message();
        if (!automatic || !line.startsWith("LAB ")) return;
        if (line.equals("LAB START")) {
            frames = missing = count = 0;
            start = System.nanoTime();
            measuring = true;
        } else if (line.startsWith("LAB RESULT ")) {
            measuring = false;
            long ms = (System.nanoTime() - start) / 1000000;
            Arrays.sort(gpu, 0, count);
            Log.i("JewelsLab", line + " window=" + frames + "/" + ms + "ms missing=" + missing
                + " gpuMedianUs=" + (count > 0 ? gpu[count/2] / 1000 : -1));
        } else {
            Log.i("JewelsLab", line);
            if (line.equals("LAB DONE")) finish();
        }
    }

    @Override protected void onDestroy() {
        if (automatic) getWindow().removeOnFrameMetricsAvailableListener(listener);
        super.onDestroy();
    }
}
