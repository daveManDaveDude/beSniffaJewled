package uk.co.davemandave.besinffajewled.tv;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import uk.co.davemandave.controls.Gamepad;
import static uk.co.davemandave.controls.PadState.*;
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

public class GameActivity extends Activity implements Gamepad.Listener {
    // Preserve the private game origin and allow one HTTPS score endpoint.
    private static final String GAME = "https://appassets.androidplatform.net/index.html";
    private static final String SCORES = "https://besniffajewled.davemandave.chatgpt.site/api/scores";
    private WebView game;
    private Gamepad gamepad;
    private int repeating;
    private final Runnable repeatStep = new Runnable() {
        public void run() {
            if (repeating == 0 || !hasWindowFocus()) return;
            send(direction(repeating),true);
            game.postDelayed(this,128);
        }
    };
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
        gamepad = new Gamepad(this,this);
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
            case KeyEvent.KEYCODE_MENU: return "menu";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: return "ok";
            case KeyEvent.KEYCODE_ESCAPE:
            case KeyEvent.KEYCODE_BACK: return "back";
            default: return null;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (gamepad.key(event)) return true;
        String key = command(event.getKeyCode());
        if (key == null) return super.dispatchKeyEvent(event);
        if (event.getAction() != KeyEvent.ACTION_DOWN) return true;
        boolean step = !key.equals("ok") && !key.equals("back") && !key.equals("menu");
        if (event.getRepeatCount() > 0 && (!step ||
                event.getEventTime() - event.getDownTime() < 350 ||
                event.getEventTime() - lastStep < 125)) return true;
        if (step) lastStep = event.getEventTime();
        stopRepeating();
        send(key,false);
        return true;
    }

    private static String direction(int bit) {
        return bit==LEFT ? "left" : bit==RIGHT ? "right" : bit==UP ? "up" : "down";
    }

    private void stopRepeating() {
        repeating=0;
        game.removeCallbacks(repeatStep);
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        return gamepad.motion(e) || super.dispatchGenericMotionEvent(e);
    }

    @Override public void padChanged(int before,int now) {
        int fresh=now&~before;
        int step=cardinal(directions(now,true));
        int flick=cardinal(rightStick(now));
        String key=(fresh&CIRCLE)!=0?"back":(fresh&OPTIONS)!=0?"menu":
            (fresh&CROSS)!=0?"ok":(fresh&SQUARE)!=0?"hint":(fresh&TRIANGLE)!=0?"sound":
            (fresh&CREATE)!=0?"help":(fresh&L1)!=0?"magic":(fresh&R1)!=0?"scores":null;
        if (key==null && flick!=0 && rightStick(before)==0) key="swap-"+direction(flick);
        if (key!=null || repeating!=step) stopRepeating();
        if (key!=null) {
            send(key,true);
        } else if (step!=0 && step!=cardinal(directions(before,true))) {
            send(direction(step),true);
            repeating=step;
            game.postDelayed(repeatStep,330);
        }
    }

    @Override public void padLost() {
        stopRepeating();
        send("padOff",false);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus && gamepad!=null) {stopRepeating();gamepad.reset();}
    }

    // Only fixed command literals and a boolean cross the WebView boundary.
    private void send(String key,boolean controller) {
        // The game handles Back. Only an explicit OK on Exit game can finish
        // this Activity. A missing hook during startup must never look like Exit.
        game.evaluateJavascript("typeof window.tvKey === 'function' ? window.tvKey('" + key + "'," + controller + ") : null",
            handled -> {
                if ("ok".equals(key) && "false".equals(handled) && !isFinishing()) finish();
            });
    }

    @SuppressWarnings("deprecation") // Android 12 also sends Back via this callback.
    @Override public void onBackPressed() {stopRepeating();send("back",false);}

    @Override protected void onPause() {
        stopRepeating();
        gamepad.stop();
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        gamepad.start();
        game.onResume();
    }

    @Override protected void onDestroy() {
        if (game.getParent() instanceof ViewGroup) ((ViewGroup)game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
