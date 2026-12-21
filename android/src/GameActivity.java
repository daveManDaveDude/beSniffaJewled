package uk.co.davemandave.besinffajewled.tv;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowInsets;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.JsPromptResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;

public class GameActivity extends Activity {
    // Preserve the private game origin and allow one HTTPS score endpoint.
    private static final String GAME = "https://appassets.androidplatform.net/index.html";
    private static final String SCORES = "https://besniffajewled.davemandave.chatgpt.site/api/scores";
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
        if (GAME.equals(url)) settings.setUserAgentString(settings.getUserAgentString() + " PippaTV/1");
        game.setWebChromeClient(new WebChromeClient() {
            // Older TV WebViews can keep localStorage only until process death.
            // Accept four bounded records from the packaged game only. No native
            // prompt is displayed and benchmark origins cannot read play saves.
            @Override public boolean onJsPrompt(WebView view, String source, String key,
                    String value, JsPromptResult result) {
                if (!GAME.equals(url) || !GAME.equals(source) ||
                        !("beSinffaJewled.v1.board".equals(key) || "beSinffaJewled.v1.sound".equals(key) ||
                          "beSinffaJewled.v1.crew".equals(key) || "beSinffaJewled.v1.scores".equals(key)) ||
                        value == null || value.length() > 32768) {
                    result.cancel();
                    return true;
                }
                SharedPreferences saves = getSharedPreferences("game", MODE_PRIVATE);
                if (value.isEmpty()) {
                    result.confirm(saves.getString(key, ""));
                } else {
                    saves.edit().putString(key, value).apply();
                    result.confirm("saved");
                }
                return true;
            }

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
                if (GAME.equals(url) && !request.isForMainFrame() && SCORES.equals(request.getUrl().toString())
                        && ("GET".equals(request.getMethod()) || "POST".equals(request.getMethod()) ||
                            "OPTIONS".equals(request.getMethod()))) return null;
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
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_BUTTON_START: return "menu";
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
        boolean step = !key.equals("ok") && !key.equals("back") && !key.equals("menu");
        if (event.getRepeatCount() > 0 && (!step ||
                event.getEventTime() - event.getDownTime() < 350 ||
                event.getEventTime() - lastStep < 125)) return true;
        if (step) lastStep = event.getEventTime();
        send(key);
        return true;
    }

    private void send(String key) {
        // The game handles Back. Only an explicit OK on Exit game can finish
        // this Activity. A missing hook during startup must never look like Exit.
        game.evaluateJavascript("typeof window.tvKey === 'function' ? window.tvKey('" + key + "') : null",
            handled -> {
                if ("ok".equals(key) && "false".equals(handled) && !isFinishing()) finish();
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
