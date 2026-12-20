package uk.co.davemandave.besinffajewled.tv;

import android.app.Activity;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowInsets;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;

public class GameActivity extends Activity {
    // Stable private origin for localStorage. There is no network permission,
    // JavaScript interface, file URL access or external navigation.
    private static final String GAME = "https://appassets.androidplatform.net/index.html";
    private WebView game;
    private long lastStep;

    protected String gameUrl() { return GAME; }

    protected void gameMessage(ConsoleMessage message) {
        if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
            android.util.Log.e("PippaTV", "Game line " + message.lineNumber() + ": " + message.message());
        }
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        game = new WebView(this);
        game.setBackgroundColor(0xff080f2b);
        setContentView(game);
        getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
        WebSettings settings = game.getSettings();
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        final String url = gameUrl();
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                gameMessage(message);
                return true;
            }
        });
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (url.equals(request.getUrl().toString()) && request.isForMainFrame()) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException e) {
                        throw new IllegalStateException("Missing packaged game", e);
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
        });
        game.loadUrl(url);
    }

    private static String command(int key) {
        switch (key) {
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_ESCAPE:
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_BUTTON_B: return "back";
            default: return null;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        String key = command(event.getKeyCode());
        if (key == null) return super.dispatchKeyEvent(event);
        if (event.getAction() != KeyEvent.ACTION_DOWN) return true;
        boolean step = !key.equals("ok") && !key.equals("back");
        if (event.getRepeatCount() > 0 && (!step ||
                event.getEventTime() - event.getDownTime() < 350 ||
                event.getEventTime() - lastStep < 125)) return true;
        if (step) lastStep = event.getEventTime();
        send(key);
        return true;
    }

    private void send(String key) {
        game.evaluateJavascript("typeof window.tvKey === 'function' && window.tvKey('" + key + "')",
            handled -> {
                if ("back".equals(key) && !"true".equals(handled) && !isFinishing()) finish();
            });
    }

    @SuppressWarnings("deprecation") // Android 12 also sends Back via this callback.
    @Override public void onBackPressed() { send("back"); }

    @Override protected void onPause() {
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }

    @Override protected void onDestroy() {
        if (game.getParent() instanceof ViewGroup) ((ViewGroup)game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
