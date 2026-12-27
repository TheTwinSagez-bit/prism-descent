package io.github.thetwinsagez_bit.prismdescent;

import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The app's own window (MainActivity.java, as it is) in a plain JVM, with stand-ins for Android's classes, a clock that is set by hand and a web view that
 * answers as each case says. What comes twice, too late or never cannot be ordered from an emulator: here it can. Started by ../window.js.
 */
public final class Drive {
  static final String SITE = "https://thetwinsagez-bit.github.io/prism-descent/", LINK = SITE + "?seed=ABD&mode=hardcore", RACE = SITE + "race/?seed=ABD";
  static final String[] ANSWERS = { "the page", "the page after 19 s", "the page after 20 s", "503", "503 in the moment the patience ends", "503, and an error with it", "503, and an error 30 ms later", "503, and an error 5 s later", "refused",
      "wrong certificate", "wrong certificate, and an error with it", "wrong certificate, and an error 30 ms later", "nothing" };
  static MainActivity app; static String answer; static int bad, all;
  static int draws; static boolean painted; // how long the page's next picture takes, in ms; has it drawn its loading screen before the app asks?
  static final List<String> loads = new ArrayList<>(); static final Map<WebView, String> shown = new HashMap<>(); static final Handler web = new Handler(null);

  static Object get(String name) { try { Field f = MainActivity.class.getDeclaredField(name); f.setAccessible(true); return f.get(app); } catch (ReflectiveOperationException e) { throw new IllegalStateException(e); } }
  static void set(String name, Object v) { try { Field f = MainActivity.class.getDeclaredField(name); f.setAccessible(true); f.set(app, v); } catch (ReflectiveOperationException e) { throw new IllegalStateException(e); } }
  static WebView page() { return (WebView) get("web"); }
  /** What the page says to the app, as src/app.js does. */
  static void say(String name, Object... v) {
    try { for (Method m : page().bridge.getClass().getDeclaredMethods()) if (m.getName().equals(name)) { m.setAccessible(true); m.invoke(page().bridge, v); return; } throw new IllegalStateException(name); } catch (ReflectiveOperationException e) { throw new IllegalStateException(e); }
  }
  /** The clock goes on by so much, and everything that is due happens in its order. */
  static void wait(int ms) {
    long end = SystemClock.now + ms;
    for (;;) { Handler.M next = null; for (Handler.M m : Handler.Q) if (m.at <= end && (next == null || m.at < next.at || m.at == next.at && m.no < next.no)) next = m; if (next == null) break; Handler.Q.remove(next); SystemClock.now = Math.max(SystemClock.now, next.at); next.r.run(); }
    SystemClock.now = end;
  }
  static void later(WebView w, int ms, Runnable r) { web.postDelayed(() -> { if (!w.dead) r.run(); }, ms); }
  static void arrives(WebView w, String url, String what, int ms) {
    later(w, ms, () -> { shown.put(w, what + " " + url.replace(SITE, "/")); w.client.onPageCommitVisible(w, url); }); later(w, ms + 300, () -> { if (page() == w) say("ready"); }); later(w, ms + 400, () -> w.client.onPageFinished(w, url));
  }
  static void answers(WebView w, String url) {
    WebResourceRequest q = new WebResourceRequest(url); String a = answer; loads.add(url.replace(SITE, "/"));
    if (w.client.shouldInterceptRequest(w, q) != null) { arrives(w, url, "copy", 100); return; }
    Runnable error = () -> w.client.onReceivedError(w, q, new WebResourceError());
    if (a.startsWith("the page")) arrives(w, url, "live", a.contains("19") ? 19_000 : a.contains("20") ? 19_700 : 100);
    if (a.equals("refused")) later(w, 50, error);
    if (a.startsWith("503")) later(w, a.contains("patience") ? 20_000 : 200, () -> w.client.onReceivedHttpError(w, q, new WebResourceResponse(503)));
    if (a.startsWith("wrong")) later(w, 200, () -> w.client.onReceivedSslError(w, new SslErrorHandler(), new SslError()));
    if (a.contains("error")) later(w, a.contains("30 ms") ? 230 : a.contains("5 s") ? 5200 : 200, error);
  }
  static void open(String link, String how) {
    Handler.Q.clear(); loads.clear(); shown.clear(); Log.L.clear(); AssetManager.lacks = false; answer = how; draws = 60; painted = false; SystemClock.now += 100_000; app = new MainActivity(); set("gone", 0); set("goneAt", 0L);
    WebView.L = (w, what, x, y) -> {
      if (what.equals("load")) answers(w, (String) x);
      if (what.equals("js")) later(w, 5, () -> { @SuppressWarnings("unchecked") ValueCallback<String> back = (ValueCallback<String>) y; if (back != null) back.onReceiveValue(!((String) x).contains("first-contentful-paint") ? "false" : !shown.containsKey(w) ? "0" : painted ? "2" : "1"); });
      if (what.equals("visual")) later(w, draws, () -> ((WebView.VisualStateCallback) y).onComplete((Long) x));
    };
    if (link != null) app.setIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(link)));
    app.onCreate(null); front();
  }
  static void front() { app.onStart(); resume(); app.onWindowFocusChanged(true); }
  /** As Android does it (ActivityThread.handleResumeActivity): what a view asks for at this moment is the window's own wish from now on. */
  static void resume() { app.onResume(); if (asks((View) get("root"))) app.getWindow().own |= 128; }
  static boolean asks(View v) { if (v.on) return true; if (v instanceof ViewGroup) for (View k : ((ViewGroup) v).kids) if (asks(k)) return true; return false; }
  static boolean lit() { return asks((View) get("root")) || (app.getWindow().own & 128) != 0; }
  /** A link that comes while the window is in front. The page asks for it and goes there, as App.receive in src/app.js does. */
  static void link(String url) { app.onPause(); app.onNewIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); resume(); arrives(page(), url, "live", 200); }
  static void away() { app.onWindowFocusChanged(false); app.onPause(); app.onStop(); }
  static void ends(boolean crash) { page().client.onRenderProcessGone(page(), new RenderProcessGoneDetail(crash)); }
  static Button again() { for (View v : new ArrayList<>(((ViewGroup) get("root")).kids)) if (v instanceof LinearLayout) for (View k : ((ViewGroup) v).kids) if (k instanceof Button) return (Button) k; return null; }
  static void press() { Button b = again(); if (b != null) b.click.onClick(b); }
  /** What the player has before them: the page ("live /"), the start picture, or a word of the app and its button. */
  static String view() {
    for (View v : ((ViewGroup) get("root")).kids) if (v instanceof LinearLayout) for (View k : ((ViewGroup) v).kids) if (k instanceof TextView && !(k instanceof Button)) { int t = ((TextView) k).text; return t == R.string.not_loaded ? "could not be loaded" : t == R.string.crashed ? "ended again and again" : "text " + t; }
    return page() == null ? "nothing" : ((View) get("cover")).vis != View.GONE ? "start picture" : shown.getOrDefault(page(), "nothing");
  }
  static int bars() { return ((Window.C) app.getWindow().c).how; } // 1: one swipe goes back; 2: it only shows the phone's bars
  static void is(String what, Object seen, Object want) { all++; boolean ok = String.valueOf(seen).equals(String.valueOf(want)); if (!ok) bad++; System.out.println((ok ? "ok   " : "FAIL ") + what + (ok ? "" : ": " + seen + ", not " + want + "; " + loads + "; " + Log.L)); }

  public static void main(String[] args) {
    for (String how : ANSWERS) for (String link : new String[] { null, LINK, RACE }) {
      boolean live = how.startsWith("the page"); String at = link == null ? "/" : link.replace(SITE, "/"), name = (link == null ? "a start" : link == LINK ? "a start by a link" : "a start by a link to a page that the copy does not know") + "; the site answers: " + how;
      open(link, how); wait(60_000); is(name, view(), (live ? "live " : "copy ") + (live || link != RACE ? at : "/"));
      answer = "the page"; is("     and the next page comes from the site", page() == null ? "no page" : page().client.shouldInterceptRequest(page(), new WebResourceRequest(SITE)) == null, true);
    }
    open(null, "refused"); AssetManager.lacks = true; wait(60_000); is("neither the site nor the copy inside: a word about it", view(), "could not be loaded"); answer = "the page"; press(); wait(3000); is("     and its button tries again", view(), "live /");

    open(null, "the page"); draws = 11_000; wait(10_000); is("the page is there, its first picture takes eleven seconds: the start picture until then", view(), "start picture"); wait(2000); is("     and then the page", view(), "live /");
    open(null, "the page"); draws = 11_000; painted = true; wait(3000); is("the page has drawn its loading screen, and is busy for eleven seconds then: the loading screen is to be seen", view(), "live /");
    open(null, "the page"); draws = 1_000_000; wait(14_000); is("a web view that never tells: the start picture", view(), "start picture"); wait(2000); is("     but not for ever", view(), "live /");
    open(null, "the page"); wait(5000); app.onPause(); app.onNewIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(LINK))); resume(); page().client.onReceivedError(page(), new WebResourceRequest(LINK), new WebResourceError()); wait(5000); is("a link that comes later, and the site does not answer: the copy inside the app, with the course of the link", view(), "copy /?seed=ABD&mode=hardcore");
    open(LINK, "the page after 19 s"); wait(5000); answer = "the page"; ends(false); wait(5000); is("the page's process ends before the page of a link is there: that link again", view(), "live /?seed=ABD&mode=hardcore");
    open(LINK, "the page after 19 s"); wait(5000); answer = "the page"; away(); ends(false); wait(5000); front(); wait(5000); is("     also when nobody looked at that moment", view(), "live /?seed=ABD&mode=hardcore");

    Build.VERSION.SDK_INT = 30; open(null, "the page"); wait(5000); int f = app.getWindow().getDecorView().old; is("Android 11 gives the edges of the whole screen only to a window that asks in the old way: it does, and in the new way, too", ((f & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) != 0 && (f & View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY) != 0) + " " + bars(), "true 2"); Build.VERSION.SDK_INT = 34;

    open(null, "the page"); wait(5000); is("in the menus one swipe goes back", bars(), 1); say("play", true); say("awake", true); wait(100); is("in a run, or in a replay, it does not, the edges are the game's, and the screen stays on", bars() + " " + page().excl + " " + lit(), "2 1 true");
    link(LINK); wait(5000); is("     and after another page has come by a link, all is as in the menus", bars() + " " + page().excl + " " + lit(), "1 0 false");
    say("play", true); say("awake", true); wait(100); away(); front(); wait(100); is("away and back in a replay: the screen stays on, the edges are the game's", bars() + " " + page().excl + " " + lit(), "2 1 true"); say("awake", false); wait(100); is("     and at its end the screen may go dark, the edges stay the game's", bars() + " " + page().excl + " " + lit(), "2 1 false");
    say("awake", true); wait(100); resume(); ends(false); wait(5000); is("the page's process ends in a replay: the screen may go dark again", view() + " " + lit(), "live / false");
    say("play", true); wait(100); ends(false); wait(5000); is("the page's process ends in a run: the game comes again, and one swipe goes back", view() + " " + bars() + " " + page().excl, "live / 1 0");

    open(LINK, "the page"); wait(5000); for (int i = 1; i < 4; i++) { ends(false); wait(4000); is("the page's process ends for want of memory, " + i + " within a minute: again", view(), "live /"); }
    ends(false); wait(4000); is("     but not for ever", view(), "ended again and again"); press(); wait(4000); is("     and its button tries again", view(), "live /"); ends(false); wait(61_000); for (int i = 0; i < 5; i++) { ends(false); wait(61_000); } is("     now and then is not again and again", view(), "live /");
    open(null, "the page"); wait(5000); ends(true); wait(4000); is("the page's process crashes: again, once", view(), "live /"); say("awake", true); wait(100); ends(true); wait(4000); is("     and not a second time within a minute, and the screen may go dark over the word about it", view() + " " + lit(), "ended again and again false");
    open(null, "the page"); wait(5000); int n = loads.size(); away(); ends(false); wait(30_000); is("it ends while nobody looks: nothing is loaded then", loads.size(), n); front(); wait(4000); is("     and the game is there when the player comes back", view() + " " + loads.size(), "live / " + (n + 1));
    System.out.println("window: " + (all - bad) + " passed, " + bad + " failed"); System.exit(bad == 0 ? 0 : 1);
  }
}
