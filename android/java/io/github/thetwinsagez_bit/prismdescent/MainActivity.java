package io.github.thetwinsagez_bit.prismdescent;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.Rect;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup.LayoutParams;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The game's page in a window of its own. All of the game is that page, so a new version of the game is in the app as soon as
 * it is published; the copy inside the app is for a first start without a connection, or while the site does not answer. This class adds only what a browser
 * has and a bare web view lacks: the whole screen, the back gesture, sharing and saving, choosing a file, and links that
 * belong to other apps. The page knows it by the last word of its user agent (PrismDescentApp/1) and calls Bridge below.
 */
public final class MainActivity extends Activity {
  /** The app's number, part of the user agent: what the page may expect of it. The same as android:versionCode, raised with every new file. */
  static final int BRIDGE = 1;
  private static final String LIVE = "https://thetwinsagez-bit.github.io/prism-descent/", TAG = "PrismDescent";
  /** In Android's emulator the tests open the page of the build they check, and look into it. On a phone it is always LIVE, also where its system is not a "user" one. */
  private static final boolean TRIED = !"user".equals(Build.TYPE) && "ranchu".equals(Build.HARDWARE);
  private static final int CHOOSE = 1, KEEP_AS = 2, PATIENCE = 20_000;
  private static int gone; private static long goneAt; // how often, and when last, the page's process ended by itself

  private final Handler ui = new Handler(Looper.getMainLooper());
  private final ExecutorService files = Executors.newSingleThreadExecutor();
  private final Map<String, String> kept = new ConcurrentHashMap<>();
  private String site = LIVE;
  private FrameLayout root;
  private WebView web;
  private View cover; // what the player sees until the game is there
  private int loads; // how often a page has been asked for
  private String asked = LIVE; // the last one
  private boolean there; // the game's page has arrived
  private boolean fell; // the copy inside the app has been asked for, and has not arrived yet
  private volatile boolean packaged; // the next page comes from the app itself
  private boolean playing, untold, taken, swiped; // (swiped: Back is a gesture on this phone, not a button)
  private boolean seen, unopened; // is the window in view? Has the page to be opened again when it is?
  private long backAt = -9999;
  private volatile String incoming = "";
  private ValueCallback<Uri[]> chosen;
  private byte[] toKeep;

  // ---------- the window ----------
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (TRIED && getIntent().getStringExtra("site") != null) site = getIntent().getStringExtra("site");
    untold = untold();
    root = new FrameLayout(this);
    setContentView(root);
    Window w = getWindow();
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = w.getAttributes();
      p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      w.setAttributes(p);
    }
    if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
    root.setOnApplyWindowInsetsListener((v, in) -> room(in));
    whole();
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    // (what another app has handed over counts once: when the system makes this window anew later on, it comes with the same intent again)
    ui.post(new Runnable() { long last = SystemClock.uptimeMillis(); @Override public void run() { long now = SystemClock.uptimeMillis(); if (now - last > 450) Log.i(TAG, "STOOD STILL for " + (now - last - 50) + " ms"); last = now; ui.postDelayed(this, 50); } });
    open(take(state != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : getIntent()));
  }

  /**
   * The whole screen. In the menus the back gesture works at once though the system's bars are hidden (from Android 12 on; before, the first
   * swipe only shows them), and bars that a swipe has brought go by themselves, see room(). During a run, and while a thumb may still be
   * steering after it, a swipe shows them only.
   */
  @SuppressWarnings("deprecation")
  private void whole() {
    Log.i(TAG, "WHOLE, playing " + playing);
    if (Build.VERSION.SDK_INT >= 30) {
      WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return;
      c.setSystemBarsBehavior(playing || Build.VERSION.SDK_INT < 31 ? WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE : WindowInsetsController.BEHAVIOR_DEFAULT);
      c.hide(WindowInsets.Type.systemBars());
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
          | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
  }
  @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); Log.i(TAG, "FOCUS " + on); if (on) { whole(); root.requestApplyInsets(); } }
  // (now and then the system tells of bars and cutouts first, and of the half screen or the turn they belong to afterwards: so once more, see room)
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); root.requestApplyInsets(); }
  @Override public void onMultiWindowModeChanged(boolean on, Configuration c) { super.onMultiWindowModeChanged(on, c); root.requestApplyInsets(); }
  /**
   * The screen stays on though nobody touches it, or may go dark as ever. Asked by the window itself, not by a view in it (setKeepScreenOn): when a window comes to the
   * front while one of its views asks for that, as with a link that arrives in a replay, Android takes it for the window's own wish, and that never ends (seen on 11 to 16).
   * And Android 11 forgets with every such change how the bars are to behave.
   */
  private void lit(boolean on) {
    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    whole();
  }
  private final Runnable calm = this::whole;
  private void calm(int ms) { Log.i(TAG, "CALM " + ms); ui.removeCallbacks(calm); ui.postDelayed(calm, ms); }
  /** A web view as Android 11 came with (83) does not tell a page where the cutout is; that of Android 12 (91) does. */
  private static boolean untold() {
    try { return Integer.parseInt(WebView.getCurrentWebViewPackage().versionName.split("\\.")[0]) < 91; } catch (RuntimeException e) { return false; }
  }

  /**
   * The page ends above the keyboard, and beside the system's bars where they stay in view: two apps side by side, a window on a desktop.
   * Of the camera's cutout it is told by the web view itself, or it begins below it where the web view does not.
   */
  @SuppressWarnings("deprecation")
  private WindowInsets room(WindowInsets in) {
    Rect r = new Rect(); boolean part = isInMultiWindowMode(); int keys;
    if (untold && Build.VERSION.SDK_INT >= 28) {
      DisplayCutout c = in.getDisplayCutout();
      if (c == null && !part && Build.VERSION.SDK_INT >= 30 && getDisplay() != null) c = getDisplay().getCutout(); // (a window that was just made anew was not told, once)
      if (c != null) r.set(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
    }
    if (Build.VERSION.SDK_INT >= 30) {
      keys = in.getInsets(WindowInsets.Type.ime()).bottom; swiped = in.getInsets(WindowInsets.Type.systemGestures()).left > 0;
      if (!part && in.isVisible(WindowInsets.Type.statusBars())) calm(SystemClock.uptimeMillis() - backAt < 1000 ? 300 : 3500);
      if (part) { Insets b = in.getInsets(WindowInsets.Type.systemBars()); r.set(Math.max(r.left, b.left), Math.max(r.top, b.top), Math.max(r.right, b.right), Math.max(r.bottom, b.bottom)); }
    } else {
      // (how high the bar with Back and Home is, only the window itself still says. As high as that it is this bar, which is hidden)
      int all = in.getSystemWindowInsetBottom(); WindowInsets w = root.getRootWindowInsets(); keys = w != null && all > w.getStableInsetBottom() ? all : 0;
      if (part) r.set(Math.max(r.left, in.getSystemWindowInsetLeft()), Math.max(r.top, in.getSystemWindowInsetTop()), Math.max(r.right, in.getSystemWindowInsetRight()), Math.max(r.bottom, all));
    }
    if (Build.VERSION.SDK_INT >= 30) Log.i(TAG, "ROOM in " + (in.getDisplayCutout() == null ? null : in.getDisplayCutout().getSafeInsetTop()) + ", display " + (getDisplay() == null ? "none" : getDisplay().getCutout() == null ? null : getDisplay().getCutout().getSafeInsetTop()) + ", untold " + untold + ", part " + part + ", keys " + keys + " -> " + r.top + " (was " + root.getPaddingTop() + ") " + Integer.toHexString(System.identityHashCode(root)));
    root.setPadding(r.left, r.top, r.right, Math.max(keys, r.bottom));
    // (what the page keeps clear of here already, the web view is not told a second time; nor of bars that are over it for a moment only)
    if (Build.VERSION.SDK_INT >= 30) return new WindowInsets.Builder(in).setInsets(WindowInsets.Type.ime(), Insets.NONE).setInsets(WindowInsets.Type.systemBars(), Insets.NONE).build();
    if (keys == 0 && !part) return in;
    return part ? in.consumeSystemWindowInsets() : in.replaceSystemWindowInsets(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), 0);
  }

  // ---------- the page ----------
  private void open(String url) {
    try { web = new WebView(this); } catch (RuntimeException e) { Log.w(TAG, "no web view", e); say(R.string.no_web_view); return; }
    if (TRIED) WebView.setWebContentsDebuggingEnabled(true);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setUseWideViewPort(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100); // (the game has text sizes of its own and is told the phone's, see Bridge.textSize)
    s.setUserAgentString(s.getUserAgentString() + " PrismDescentApp/" + BRIDGE);
    web.setBackgroundColor(getColor(R.color.ink));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    // holding a finger down belongs to the game; in a text field it stays the way to paste
    web.setOnLongClickListener(v -> { Log.i(TAG, "HELD on " + web.getHitTestResult().getType()); return web.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE; });
    web.setHapticFeedbackEnabled(false);
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Asks());
    // from its second start on, the page is asked for by its service worker
    ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest q) { return packaged && inside(q.getUrl()) ? copy() : null; }
    });
    web.setDownloadListener((u, agent, how, type, size) -> outside(Uri.parse(u)));
    web.addJavascriptInterface(new Bridge(), "PrismApp");
    web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> edges());
    cover = new View(this); cover.setBackgroundResource(R.drawable.start);
    root.addView(web, new FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
    root.addView(cover, new FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
    load(url);
  }

  private void load(String url) {
    there = false; loads++; asked = url;
    web.loadUrl(url);
    ui.removeCallbacks(slow);
    ui.postDelayed(slow, PATIENCE);
  }
  private final Runnable slow = () -> { if (!there) fall("nothing after " + PATIENCE + " ms"); };

  /** Is it the game that is there, and not an error page or one that only leads on? (Older versions of the game do not call Bridge.ready) */
  private void look(boolean whole) {
    final WebView w = web; if (w == null) return;
    w.evaluateJavascript("!!document.getElementById('" + (whole ? "app" : "load-txt") + "')", (v) -> { if (w != web || !"true".equals(v)) return; if (whole) arrived(); else uncover(); });
  }
  /** The start picture goes when the page's own is drawn: before that the web view is an empty sheet, on Android 12 a grey one. Not later than after two seconds: a slow phone's page is busy for longer, and says how far it is. */
  private void uncover() {
    final WebView w = web; final int n = loads; if (w == null) return; final long t0 = SystemClock.uptimeMillis(); Log.i(TAG, "ASKED " + n + (there ? " game" : " page") + ", since the start " + (SystemClock.elapsedRealtime() - android.os.Process.getStartElapsedRealtime()));
    final Runnable off = () -> { if (w == web && n == loads) cover.setVisibility(View.GONE); };
    w.postVisualStateCallback(n, new WebView.VisualStateCallback() { @Override public void onComplete(long id) { Log.i(TAG, "DRAWN " + n + (there ? " game" : " page") + " after " + (SystemClock.uptimeMillis() - t0) + " ms, since the start " + (SystemClock.elapsedRealtime() - android.os.Process.getStartElapsedRealtime())); off.run(); } });
    ui.postDelayed(off, 2000);
  }
  private void arrived() { there = true; fell = packaged = false; ui.removeCallbacks(slow); uncover(); root.requestApplyInsets(); }

  /** The site does not answer: the copy inside the app. If that does not arrive either, nothing helps. */
  private void fall(String why) {
    Log.w(TAG, "the site does not answer (" + why + ")" + (fell ? ", nor does the copy inside the app" : ": the copy inside the app"));
    if (web == null) return;
    there = false; final int n = ++loads; cover.setVisibility(View.VISIBLE);
    if (fell) { shut(web); say(R.string.not_loaded); return; }
    fell = packaged = true;
    // (a link keeps the course it names, but the copy knows no other page. And a page that arrives after all in this very moment stays)
    final String url = asked.startsWith(site + "race/") ? site : asked;
    ui.post(() -> { if (web != null && n == loads && !there) load(url); });
  }
  /** The page as it was when the app was built, once: the next time the site is asked again. */
  private WebResourceResponse copy() {
    packaged = false;
    try {
      InputStream page = getAssets().open("index.html");
      Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store");
      return new WebResourceResponse("text/html", "utf-8", 200, "OK", h, page);
    } catch (IOException e) { return null; }
  }
  private void shut(WebView v) { root.removeAllViews(); v.destroy(); web = null; playing = false; lit(false); }

  /** Is this address the game itself? Everything else belongs to the browser. */
  private boolean inside(Uri u) {
    String s = u.toString(); int end = s.length(); for (char c : new char[] { '?', '#' }) { int i = s.indexOf(c); if (i >= 0 && i < end) end = i; }
    s = s.substring(0, end);
    return s.equals(site) || s.equals(site + "index.html") || s.equals(site + "race/") || s.equals(site + "race/index.html");
  }

  private final class Pages extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
      Log.i(TAG, "LEADS to " + q.getUrl() + ", by a finger " + q.hasGesture());
      if (!q.isForMainFrame() || inside(q.getUrl())) return false;
      if (q.hasGesture()) outside(q.getUrl());
      return true;
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
      return packaged && q.isForMainFrame() ? copy() : null;
    }
    @Override public void onPageCommitVisible(WebView v, String url) { Log.i(TAG, "COMMIT, since the start " + (SystemClock.elapsedRealtime() - android.os.Process.getStartElapsedRealtime())); look(false); }
    @Override public void onPageFinished(WebView v, String url) { look(true); }
    @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) { if (q.isForMainFrame()) failed(e.getErrorCode() + " " + e.getDescription()); }
    @Override public void onReceivedHttpError(WebView v, WebResourceRequest q, WebResourceResponse r) { if (q.isForMainFrame()) failed("status " + r.getStatusCode()); }
    @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) { h.cancel(); if (!there) failed("certificate " + e.getPrimaryError()); }
    /** (Once the copy inside has been asked for, this is one more word about the address that was given up, however late it comes. The copy itself has the time it needs) */
    private void failed(String why) { if (!fell) fall(why); }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      long now = SystemClock.elapsedRealtime(); gone = now - goneAt < 60_000 ? gone + 1 : 1; goneAt = now;
      Log.w(TAG, "the page's process ended" + (d.didCrash() ? " (it crashed), " : ", ") + gone);
      shut(v); fell = false;
      // (ended by the system for want of memory: simply again, but not while nobody sees it, and not for ever)
      if (gone > (d.didCrash() ? 1 : 3)) say(R.string.crashed); else if (seen) open(site); else unopened = true;
      return true;
    }
  }

  private final class Asks extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
      if (chosen != null) chosen.onReceiveValue(null);
      chosen = done;
      try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), CHOOSE); return true; }
      catch (RuntimeException e) { chosen = null; toast(R.string.nothing_opens); return false; }
    }
  }

  private void outside(Uri u) {
    String s = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.ROOT);
    if (!s.equals("https") && !s.equals("http") && !s.equals("mailto")) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (RuntimeException e) { toast(R.string.nothing_opens); }
  }

  // ---------- back, and what comes from other apps ----------
  /** The page goes back to where the player came from; at its menu the app steps aside and stays as it is. */
  private void back() {
    if (playing && taken) { taken = false; return; }
    if (swiped) { calm(300); backAt = SystemClock.uptimeMillis(); } // (the gesture has brought the system's bars, too)
    if (web == null || !there) { moveTaskToBack(true); return; }
    final boolean[] told = { false };
    web.evaluateJavascript("(function(){try{return !!(window.PrismBack&&window.PrismBack())}catch(e){return false}})()", (v) -> { if (told[0]) return; told[0] = true; if (!"true".equals(v)) moveTaskToBack(true); });
    ui.postDelayed(() -> { if (!told[0]) { told[0] = true; moveTaskToBack(true); } }, 1500); // (a page that hangs does not hold the player)
  }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

  /** What another app hands over: a link to the game is the page to open, anything else waits for the page to ask for it. */
  private String take(Intent i) {
    Uri u = i == null || !Intent.ACTION_VIEW.equals(i.getAction()) ? null : i.getData();
    if (u == null || u.toString().length() > 500_000) return site;
    if (inside(u)) return u.toString().length() > 4000 ? site : u.toString(); // (the site refuses an address that is much longer)
    if ("prismdescent".equals(u.getScheme())) incoming = u.toString();
    return site;
  }
  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i); setIntent(i);
    String url = take(i); if (!url.equals(site)) incoming = url; // (the page decides when: a run may be going on)
    if (web != null && !incoming.isEmpty()) web.evaluateJavascript("window.PrismIncoming&&window.PrismIncoming()", null);
  }

  @Override protected void onActivityResult(int what, int how, Intent i) {
    if (what == CHOOSE && chosen != null) { chosen.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(how, i)); chosen = null; }
    if (what == KEEP_AS) {
      final byte[] b = toKeep; toKeep = null; final Uri to = i == null ? null : i.getData();
      if (how == RESULT_OK && to != null && b != null) files.execute(() -> {
        boolean ok; try (OutputStream o = getContentResolver().openOutputStream(to)) { o.write(b); ok = true; } catch (IOException | RuntimeException e) { ok = false; }
        final int t = ok ? R.string.saved : R.string.not_saved; ui.post(() -> toast(t));
      });
    }
  }

  @Override protected void onStart() { super.onStart(); seen = true; if (unopened) { unopened = false; open(site); } }
  @Override protected void onStop() { super.onStop(); seen = false; }
  @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
  @Override protected void onDestroy() {
    ui.removeCallbacksAndMessages(null); files.shutdown();
    if (web != null) { root.removeView(web); web.destroy(); web = null; }
    super.onDestroy();
  }

  /** The system's back gesture starts at the edges, where a finger that steers often is: during a run they belong to the game. */
  private void edges() {
    if (Build.VERSION.SDK_INT >= 29 && web != null) web.setSystemGestureExclusionRects(playing ? Collections.singletonList(new Rect(0, 0, web.getWidth(), web.getHeight())) : Collections.emptyList());
  }
  /**
   * Where the system keeps an edge for itself all the same (Android 11 gives a game a part of it only), its gesture takes the finger away
   * that steers, and Back follows. During a run that is no wish to stop: see back().
   */
  @Override public boolean dispatchTouchEvent(MotionEvent e) {
    int a = e.getActionMasked(); if (a != MotionEvent.ACTION_MOVE) Log.i(TAG, "TOUCH " + a + " at " + Math.round(e.getX()) + "," + Math.round(e.getY()) + ", " + (SystemClock.uptimeMillis() - e.getEventTime()) + " ms old, down for " + (e.getEventTime() - e.getDownTime()));
    if (a == MotionEvent.ACTION_DOWN) taken = false; else if (a == MotionEvent.ACTION_CANCEL) taken = true;
    return super.dispatchTouchEvent(e);
  }

  private void toast(int text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

  /** Instead of the game, when there can be none. */
  private void say(int text) {
    ui.removeCallbacks(slow);
    int d = Math.round(getResources().getDisplayMetrics().density * 24);
    TextView t = new TextView(this); t.setText(text); t.setTextSize(18); t.setTextColor(0xFFF6F1FF); t.setGravity(Gravity.CENTER);
    Button b = new Button(this); b.setText(R.string.again); b.setOnClickListener((v) -> { root.removeAllViews(); gone = 0; fell = false; open(site); });
    LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setPadding(d, d, d, d); l.setBackgroundColor(getColor(R.color.ink)); l.addView(t); l.addView(b, new LinearLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT));
    root.addView(l, new FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
  }

  // ---------- what the page can ask for (called on a thread of the web view, not on that of the window) ----------
  private final class Bridge {
    /** The game runs. (A page that was loaded anew knows nothing of the run or the replay before it: the edges, the bars and the screen are as in the menus again) */
    @JavascriptInterface public void ready() { ui.post(() -> { playing = false; calm(0); edges(); lit(false); if (web != null) arrived(); }); }

    /** The system's sheet: a picture (base64), a text, or both, to an app that the player chooses. */
    @JavascriptInterface public boolean share(String name, String type, String data, String text) {
      final Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain");
      if (text != null && !text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
      if (data != null && !data.isEmpty()) {
        try {
          Uri u = Lend.put(MainActivity.this, plain(name), Base64.decode(data, Base64.DEFAULT));
          send.setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(ClipData.newRawUri(null, u));
        } catch (IOException | RuntimeException e) { Log.w(TAG, "share", e); return false; }
      }
      ui.post(() -> { try { startActivity(Intent.createChooser(send, null)); } catch (RuntimeException e) { toast(R.string.nothing_opens); } });
      return true;
    }

    /** Puts a file on the phone. Returns the folder it is in, "ask" where the system asks the player for one, or "" if it failed. */
    @JavascriptInterface public String save(String name, String type, String data) {
      try {
        final byte[] b = Base64.decode(data, Base64.DEFAULT); final String n = plain(name);
        if (Build.VERSION.SDK_INT < 29) { // (without asking for a permission, a file gets there only by the system's own dialogue)
          ui.post(() -> { toKeep = b; try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, n), KEEP_AS); } catch (RuntimeException e) { toast(R.string.not_saved); } });
          return "ask";
        }
        boolean picture = type.startsWith("image/"); String in = picture ? Environment.DIRECTORY_PICTURES + "/Prism Descent" : Environment.DIRECTORY_DOWNLOADS;
        ContentValues c = new ContentValues(); c.put(MediaStore.MediaColumns.DISPLAY_NAME, n); c.put(MediaStore.MediaColumns.MIME_TYPE, type); c.put(MediaStore.MediaColumns.RELATIVE_PATH, in); c.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri u = getContentResolver().insert(picture ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, c); if (u == null) return "";
        try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); } catch (IOException | RuntimeException e) { getContentResolver().delete(u, null, null); return ""; }
        c.clear(); c.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(u, c, null, null);
        return in;
      } catch (RuntimeException e) { Log.w(TAG, "save", e); return ""; }
    }

    /** A run is going on, or a finger turns the camera: the edges of the screen belong to the page, not to going back. */
    @JavascriptInterface public void play(boolean on) { ui.post(() -> { playing = on; edges(); calm(on ? 0 : 2500); }); }

    /** The screen stays on though nobody touches it (a replay). */
    @JavascriptInterface public void awake(boolean on) { ui.post(() -> lit(on)); }

    /**
     * The web view writes its own storage some seconds late, and an app can end before. What is given here is there when this returns, however
     * the app ends then, and in the player's own Android backup, except names that begin with "here-": those stay on this phone.
     */
    @JavascriptInterface public void keep(String name, String text) {
      final File f = text == null || text.length() > 4_000_000 ? null : place(name); if (f == null) return;
      kept.put(name, text);
      File next = new File(f.getParentFile(), f.getName() + "+");
      try (FileOutputStream o = new FileOutputStream(next)) { o.write(text.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { Log.w(TAG, "keep", e); return; }
      if (!next.renameTo(f)) { Log.w(TAG, "keep: " + name + " is not in its place"); return; }
      // (so that it outlives the end of the phone's battery, too: that can take a moment, and the page does not wait for it)
      try { files.execute(() -> { try (FileInputStream i = new FileInputStream(f)) { i.getFD().sync(); } catch (IOException e) { Log.w(TAG, "keep", e); } }); } catch (RuntimeException e) { Log.w(TAG, "keep", e); }
    }
    @JavascriptInterface public String kept(String name) {
      File f = place(name); if (f == null) return "";
      String t = kept.get(name); if (t != null) return t;
      try { return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
    }

    /** What another app handed over (prismdescent:… or a link to the game), once. */
    @JavascriptInterface public String incoming() { String s = incoming; incoming = ""; return s; }

    /** How large the player wants text on this phone: 1 is normal. */
    @JavascriptInterface public float textSize() { return getResources().getConfiguration().fontScale; }
  }

  private File place(String name) {
    if (name == null || !name.matches("[a-z0-9-]{1,40}")) return null;
    File d = new File(getFilesDir(), name.startsWith("here-") ? "here" : "kept"); d.mkdirs(); return new File(d, name);
  }
  private static String plain(String name) { String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._ -]", "_").replaceAll("^\\.+", ""); return n.isEmpty() ? "prism-descent" : n.length() > 80 ? n.substring(n.length() - 80) : n; }
}
