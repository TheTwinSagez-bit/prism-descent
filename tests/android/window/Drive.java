package io.github.thetwinsagez_bit.prismdescent;

import android.content.ContentResolver;
import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Log;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerController;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;

/**
 * The app's own window (MainActivity.java, as it is) in a plain JVM, with stand-ins for Android's classes, a clock that is set by hand and a web view that
 * answers as each case says. What comes twice, too late or never cannot be ordered from an emulator: here it can. Started by ../window.js.
 */
public final class Drive {
  static final String SITE = "https://thetwinsagez-bit.github.io/prism-descent/", LINK = SITE + "?seed=ABD&mode=hardcore", RACE = SITE + "race/?seed=ABD";
  static final String[] ANSWERS = { "the page", "the page after 19 s", "the page after 20 s", "503", "503 in the moment the patience ends", "503, and an error with it", "503, and an error 30 ms later", "503, and an error 5 s later", "refused",
      "wrong certificate", "wrong certificate, and an error with it", "wrong certificate, and an error 30 ms later", "nothing" };
  static MainActivity app; static String answer; static int bad, all;
  static int draws, copy; static boolean painted, worker, hangs, menu; // how long the page's next picture takes, and how long the copy inside, in ms; has the page drawn its loading screen before the app asks? Does its service worker ask for it? Does it stand still? Is it at its menu, where Back leaves?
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
    boolean old = what.equals("older"), half = what.equals("half"), other = what.equals("other"); // (one that does not call ready; one that begins and never runs; one that is not the game at all)
    later(w, ms, () -> { shown.put(w, what + " " + url.replace(SITE, "/")); w.client.onPageCommitVisible(w, url); }); if (!old && !half && !other) later(w, ms + 300, () -> { if (page() == w) say("ready"); }); if (!half) later(w, ms + 400, () -> w.client.onPageFinished(w, url));
  }
  static void answers(WebView w, String url) {
    WebResourceRequest q = new WebResourceRequest(url); String a = answer; loads.add(url.replace(SITE, "/"));
    if ((worker ? ServiceWorkerController.client.shouldInterceptRequest(q) : w.client.shouldInterceptRequest(w, q)) != null) { arrives(w, url, "copy", copy); return; }
    Runnable error = () -> w.client.onReceivedError(w, q, new WebResourceError());
    if (a.startsWith("the page")) arrives(w, url, "live", a.contains("19") ? 19_000 : a.contains("20") ? 19_700 : 100);
    if (a.equals("ready long before it is drawn")) { later(w, 1500, () -> say("ready")); later(w, 8100, () -> { shown.put(w, "live " + url.replace(SITE, "/")); w.client.onPageCommitVisible(w, url); }); later(w, 8200, () -> w.client.onPageFinished(w, url)); }
    if (a.startsWith("half") || a.equals("older") || a.equals("other")) arrives(w, url, a.split(",")[0], a.contains("19") ? 19_000 : 100);
    if (a.startsWith("refused")) later(w, a.contains("after") ? Integer.parseInt(a.replaceAll("[^0-9]", "")) : 50, error);
    if (a.startsWith("503")) later(w, a.contains("patience") ? 20_000 : 200, () -> w.client.onReceivedHttpError(w, q, new WebResourceResponse(503)));
    if (a.startsWith("wrong")) later(w, 200, () -> w.client.onReceivedSslError(w, new SslErrorHandler(), new SslError()));
    if (a.contains("error")) later(w, a.contains("30 ms") ? 230 : a.contains("5 s") ? 5200 : 200, error);
  }
  static void open(String link, String how) {
    Handler.Q.clear(); loads.clear(); shown.clear(); Log.L.clear(); AssetManager.lacks = painted = worker = hangs = menu = false; answer = how; draws = 60; copy = 100; SystemClock.now += 100_000; app = new MainActivity(); set("gone", 0); set("goneAt", 0L);
    WebView.L = (w, what, x, y) -> {
      if (what.equals("load")) answers(w, (String) x);
      if (what.equals("js") && !hangs) later(w, 5, () -> { @SuppressWarnings("unchecked") ValueCallback<String> back = (ValueCallback<String>) y; if (back != null) back.onReceiveValue(says(w, (String) x)); });
      if (what.equals("visual")) later(w, draws, () -> ((WebView.VisualStateCallback) y).onComplete((Long) x));
    };
    if (link != null) app.setIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(link)));
    app.onCreate(null); front();
  }
  /** What a script of the app hears from the page: is it the game (0), has it drawn anything yet (2) or not (1)? And has Back gone one step back? */
  static String says(WebView w, String js) {
    if (js.contains("PrismBack")) return String.valueOf(!menu); String s = shown.getOrDefault(w, "other");
    return !js.contains("first-contentful-paint") ? "null" : s.startsWith("other") || s.startsWith("half") && !js.contains("load-txt") ? "0" : painted ? "2" : "1";
  }
  static void front() { app.onStart(); resume(); app.onWindowFocusChanged(true); }
  /** As Android does it (ActivityThread.handleResumeActivity): what a view asks for at this moment is the window's own wish from now on. */
  static void resume() { app.onResume(); if (asks((View) get("root"))) app.getWindow().own |= 128; }
  static boolean asks(View v) { if (v.on) return true; if (v instanceof ViewGroup) for (View k : ((ViewGroup) v).kids) if (asks(k)) return true; return false; }
  static boolean lit() { return asks((View) get("root")) || (app.getWindow().own & 128) != 0; }
  /** A link that comes while the window is in front. The page asks for it and goes there, as App.receive in src/app.js does. */
  static void link(String url) { app.onPause(); app.onNewIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); resume(); arrives(page(), url, "live", 200); }
  /** The page goes to an address by itself. */
  static void goes(String url) { if (page() != null && !page().client.shouldOverrideUrlLoading(page(), new WebResourceRequest(url))) answers(page(), url); }
  static void touch(int what) { MotionEvent e = new MotionEvent(); e.a = what; app.dispatchTouchEvent(e); }
  /** What the app answers the page. */
  static Object ask(String name, Object... v) { try { for (Method m : page().bridge.getClass().getDeclaredMethods()) if (m.getName().equals(name)) { m.setAccessible(true); return m.invoke(page().bridge, v); } throw new IllegalStateException(name); } catch (ReflectiveOperationException e) { throw new IllegalStateException(e); } }
  /** What the app writes to files, on a thread of its own, is done. */
  static void written() { try { ((ExecutorService) get("files")).submit(() -> { }).get(); } catch (Exception e) { throw new IllegalStateException(e); } wait(10); }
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

    // the start picture: until the page is drawn, and again until the copy inside is
    String s; open(null, "the page"); wait(99); s = view(); wait(80); is("the start picture goes when the page's own is drawn, not later", s + ", " + view(), "start picture, live /");
    open(null, "the page"); draws = 11_000; wait(10_000); s = view(); wait(2000); is("the page is there, its first picture takes eleven seconds: the start picture until then", s + ", " + view(), "start picture, live /");
    open(null, "ready long before it is drawn"); draws = 6600; wait(8000); s = view(); wait(300); is("the page says that it runs long before anything of it is drawn: the start picture until then", s + ", " + view(), "start picture, live /");
    open(null, "the page"); draws = 11_000; painted = true; wait(2000); s = view(); wait(200); is("the page has drawn its loading screen, and is busy for eleven seconds then: that screen after two seconds", s + ", " + view(), "start picture, live /");
    open(null, "the page"); draws = 1_000_000; wait(14_000); s = view(); wait(2000); is("a web view that never tells: not for ever", s + ", " + view(), "start picture, live /");
    open(null, "half, after 19 s"); copy = 3000; wait(19_500); s = view(); wait(600); s += ", " + view(); wait(2500); s += ", " + view(); wait(5000); is("a page that begins and never runs: the copy, and the start picture until that is drawn", s + ", " + view(), "half /, start picture, start picture, copy /");
    open(null, "half, after 19 s"); draws = 2000; copy = 3000; wait(20_500); s = view(); wait(1500); s += ", " + view(); wait(4000); is("     also when the first page's picture comes only then", s + ", " + view(), "start picture, start picture, copy /");
    open(null, "other"); wait(19_000); s = view(); wait(60_000); is("somebody else's page in the place of the game's: the copy", s + ", " + view(), "start picture, copy /");
    open(null, "older"); wait(60_000); is("an older page, which does not say that it runs, stays", view() + " " + loads.size(), "older / 1");
    // what is wrong is known at once, and the copy does not wait for the end of the twenty seconds. It comes once
    for (String how : ANSWERS) if (how.matches("(503|wrong|refused).*") && !how.contains("patience") && !how.contains("5 s")) { open(LINK, how); wait(3000); s = view(); wait(60_000); is(how + ": the copy at once, and once", s + " " + loads.size(), "copy /?seed=ABD&mode=hardcore 2"); }
    SslErrorHandler.said = ""; open(null, "wrong certificate"); wait(5000); is("a wrong certificate is refused, never accepted", SslErrorHandler.said, "cancel");
    open(null, "refused after 19500 ms"); copy = 1000; wait(60_000); is("refused after 19.5 s: the copy has twenty seconds of its own", view(), "copy /");
    open(null, "refused after 19900 ms"); web.postDelayed(() -> SystemClock.now += 2000, 19_800); wait(60_000); is("refused while the window's thread stands still over the end of the twenty seconds: the copy", view(), "copy /");
    open(LINK, "refused"); worker = true; wait(3000); is("the page's service worker asks for it: the copy", view(), "copy /?seed=ABD&mode=hardcore");
    // a link while the game is there, and the site does not answer
    open(null, "the page"); wait(5000); app.onNewIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(LINK))); is("a link in front is there to be asked for, once", ask("incoming").toString().replace(SITE, "/") + " " + ask("incoming"), "/?seed=ABD&mode=hardcore ");
    answer = "refused"; goes(LINK); wait(5000); is("     and where the site refuses it: the copy, with its course", view(), "copy /?seed=ABD&mode=hardcore");
    open(LINK, "the page"); wait(5000); answer = "refused"; goes(LINK.replace("ABD", "XYZ")); wait(5000); is("     and not the course of the link before it", view(), "copy /?seed=XYZ&mode=hardcore");
    open(null, "refused"); wait(5000); goes(LINK); wait(5000); is("the copy is there, and the site refuses a link as well: the copy again, with its course", view() + " " + loads.size(), "copy /?seed=ABD&mode=hardcore 4");
    // nothing but the page itself counts
    open(null, "the page"); wait(5000); WebResourceRequest part = new WebResourceRequest(SITE + "icons/icon.svg"); part.main = false; page().client.onReceivedError(page(), part, new WebResourceError()); page().client.onReceivedHttpError(page(), part, new WebResourceResponse(404)); page().client.onReceivedSslError(page(), new SslErrorHandler(), new SslError()); wait(5000); is("a file of the page that fails changes nothing", view() + " " + loads.size(), "live / 1");
    android.content.Context.out.clear(); goes("https://example.com/"); wait(1000); is("an address outside the game, to which the page goes by itself, opens nowhere", view() + " " + loads.size() + " " + android.content.Context.out, "live / 1 []");
    WebResourceRequest tap = new WebResourceRequest("https://example.com/"); tap.gesture = true; s = "" + page().client.shouldOverrideUrlLoading(page(), tap); WebResourceRequest own = new WebResourceRequest(LINK); own.gesture = true; is("     and one that a finger opens, in the browser; the game's own in the app", s + " " + android.content.Context.out + " " + page().client.shouldOverrideUrlLoading(page(), own), "true [https://example.com/] false");
    page().client.onReceivedError(page(), new WebResourceRequest("https://example.com/"), new WebResourceError()); wait(5000); is("     nor is it asked for when a word about it comes all the same", view() + " " + loads, "copy / [/, /]");
    // the page's process ends in the middle of a start
    open(null, "the page"); wait(5000); answer = "nothing"; ends(false); wait(60_000); is("the page's process ends, and the site is silent then: the copy", view(), "copy /");
    open(null, "refused"); copy = 5000; wait(1000); ends(false); wait(60_000); is("the page's process ends before the copy is there, and the site refuses again: the copy", view(), "copy /");
    open(null, "the page"); wait(5000); ends(true); answer = "refused"; ends(true); wait(60_000); is("two crashes, one right after the other: a word about it, and nothing is loaded into nowhere", view(), "ended again and again");
    open(null, "the page"); wait(5000); ends(true); wait(5000); WebView last = page(); last.client.onReceivedError(last, new WebResourceRequest(SITE), new WebResourceError()); ends(true); wait(60_000); is("a crash in the very moment of a refusal: the same", view(), "ended again and again");
    open(null, "the page"); wait(101); answer = "nothing"; ends(false); wait(3000); is("what a page that has ended still answers does not count for the next one", view(), "start picture");
    open(null, "the page"); wait(5000); away(); ends(false); front(); wait(5000); away(); front(); wait(5000); is("opened again after it ended in the background: once", loads.size(), 2);
    open(LINK, "the page"); wait(5000); ends(false); wait(5000); is("the page's process ends after the course of a link was there: the plain game", view(), "live /");
    open(LINK, "the page after 19 s"); wait(5000); answer = "the page"; ends(false); wait(5000); is("the page's process ends before the page of a link is there: that link again", view(), "live /?seed=ABD&mode=hardcore");
    open(LINK, "the page after 19 s"); wait(5000); answer = "the page"; away(); ends(false); wait(5000); front(); wait(5000); is("     also when nobody looked at that moment", view(), "live /?seed=ABD&mode=hardcore");

    Build.VERSION.SDK_INT = 30; open(null, "the page"); wait(5000); is("on Android 11 the first swipe shows the bars, in the menus, too", bars(), 2);
    Build.VERSION.SDK_INT = 29; open(null, "the page"); wait(5000); int f = app.getWindow().getDecorView().old, sticky = View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY; is("Android 10 is asked for the whole screen in the old way", (f & sticky) == sticky, true); Build.VERSION.SDK_INT = 34;

    open(null, "the page"); wait(5000); is("in the menus one swipe goes back", bars(), 1); say("play", true); say("awake", true); wait(100); is("in a run, or in a replay, it does not, the edges are the game's, and the screen stays on", bars() + " " + page().excl + " " + lit(), "2 1 true");
    link(LINK); wait(5000); is("     and after another page has come by a link, all is as in the menus", bars() + " " + page().excl + " " + lit(), "1 0 false");
    say("play", true); say("awake", true); wait(100); away(); front(); wait(100); is("away and back in a replay: the screen stays on, the edges are the game's", bars() + " " + page().excl + " " + lit(), "2 1 true"); say("awake", false); wait(100); is("     and at its end the screen may go dark, the edges stay the game's", bars() + " " + page().excl + " " + lit(), "2 1 false");
    say("awake", true); wait(100); resume(); ends(false); wait(5000); is("the page's process ends in a replay: the screen may go dark again", view() + " " + lit(), "live / false");
    say("play", true); wait(100); ends(false); wait(5000); is("the page's process ends in a run: the game comes again, and one swipe goes back", view() + " " + bars() + " " + page().excl, "live / 1 0");

    open(LINK, "the page"); wait(5000); for (int i = 1; i < 4; i++) { ends(false); wait(4000); is("the page's process ends for want of memory, " + i + " within a minute: again", view(), "live /"); }
    ends(false); wait(4000); is("     but not for ever", view(), "ended again and again"); press(); wait(4000); is("     and its button tries again", view(), "live /"); ends(false); wait(61_000); for (int i = 0; i < 5; i++) { ends(false); wait(61_000); } is("     now and then is not again and again", view(), "live /");
    open(null, "the page"); wait(5000); ends(true); wait(4000); is("the page's process crashes: again, once", view(), "live /"); say("awake", true); wait(100); ends(true); wait(4000); is("     and not a second time within a minute, and the screen may go dark over the word about it", view() + " " + lit(), "ended again and again false");
    open(null, "the page"); wait(5000); int n = loads.size(); away(); ends(false); wait(30_000); is("it ends while nobody looks: nothing is loaded then", loads.size(), n); front(); wait(4000); is("     and the game is there when the player comes back", view() + " " + loads.size(), "live / " + (n + 1));

    // the bars and the edges after a run
    open(null, "the page"); wait(50); int asks = ((View) get("root")).insets; wait(5000); is("when the game has arrived, bars and cutouts are asked for again", ((View) get("root")).insets > asks, true);
    say("play", true); wait(1); s = "" + bars(); say("play", false); wait(2400); s += bars(); wait(200); is("the edges are the game's at once, and one swipe goes back again only a while after the run", s + bars(), "221");
    say("play", true); wait(100); ends(true); wait(4000); say("play", true); wait(100); ends(true); wait(100); is("two crashes in a run: over the word about it one swipe goes back", view() + " " + bars(), "ended again and again 1");
    // Back
    open(null, "the page"); app.onBackPressed(); is("Back before the page is there leaves the app", app.away, true); wait(5000); app.away = false; app.onBackPressed(); wait(3000); s = "" + app.away; menu = true; app.onBackPressed(); wait(100); is("Back goes back on the page, and leaves at its menu", s + " " + app.away, "false true");
    app.away = false; menu = false; hangs = true; app.onBackPressed(); wait(1400); s = "" + app.away; wait(200); is("Back on a page that stands still: out of the app after a second and a half", s + " " + app.away, "false true");
    app.away = false; hangs = false; menu = true; say("play", true); wait(100); touch(MotionEvent.ACTION_DOWN); touch(MotionEvent.ACTION_CANCEL); app.onBackPressed(); wait(100); s = "" + app.away; app.onBackPressed(); wait(100); is("Back in a run from a finger that the system took away does not count, the next one does", s + " " + app.away, "false true");
    // what other apps hand over counts once
    for (int i = 0; i < 2; i++) { Handler.Q.clear(); loads.clear(); app = new MainActivity(); Intent it = new Intent(Intent.ACTION_VIEW, Uri.parse(LINK)); if (i == 1) it.addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY); app.setIntent(it); app.onCreate(i == 0 ? new Bundle() : null); is(i == 0 ? "a window made anew does not open its link again" : "nor one opened from the list of apps", loads, "[/]"); }
    open("prismdescent://bring?d=zAAA", "the page"); wait(3000); is("the progress from the browser: once", loads + " " + ask("incoming") + " " + ask("incoming"), "[/] prismdescent://bring?d=zAAA ");
    // a file to be saved where the player says (Android 8 and 9): the system may end the app behind its own dialogue
    Build.VERSION.SDK_INT = 28; open(null, "the page"); wait(5000); Intent to = new Intent("", Uri.parse("content://documents/1"));
    for (int i = 0; i < 2; i++) { ContentResolver.said = ""; Toast.said = 0; s = "" + ask("save", "prism-descent-save.json", "application/json", "eyJ4IjoxfQ=="); wait(100); if (i == 1) { open(null, "the page"); wait(5000); } app.onActivityResult(2, -1, to); written(); is(i == 0 ? "Android 9: a file goes where the player says" : "     also when the app was ended meanwhile, and the window is a new one", s + ", " + ContentResolver.said + ", " + (Toast.said == R.string.saved), "ask, {\"x\":1} into content://documents/1, true"); }
    ContentResolver.said = ""; Toast.said = 0; app.onActivityResult(2, 0, null); app.onActivityResult(2, 0, to); written(); is("     and nothing happens when the player says no", ContentResolver.said + Toast.said, "0"); Build.VERSION.SDK_INT = 34;
    // away, and gone
    open(null, "the page"); wait(5000); away(); s = "" + page().paused; front(); is("the page rests while the app is away", s + " " + page().paused, "true false"); int was = app.getWindow().c.hidden, told = ((View) get("root")).insets; app.onWindowFocusChanged(true); is("in front again: the bars are sent away, and what is known of them is asked for", (app.getWindow().c.hidden > was) + " " + (((View) get("root")).insets > told), "true true");
    open(null, "refused"); wait(20); away(); app.onDestroy(); wait(60_000); is("the window ends in the middle of a start: nothing happens afterwards", loads.size() + " " + Log.L, "1 []");
    System.out.println("window: " + (all - bad) + " passed, " + bad + " failed"); System.exit(bad == 0 ? 0 : 1);
  }
}
