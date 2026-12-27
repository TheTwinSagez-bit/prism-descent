package io.github.thetwinsagez_bit.prismdescent;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;

/** The picture that is being shared: the app that the player chose may read this one file, and only that app. */
public final class Lend extends ContentProvider {
  private static File dir(Context c) { return new File(c.getCacheDir(), "lend"); }

  static Uri put(Context c, String name, byte[] data) throws IOException {
    File d = dir(c); d.mkdirs();
    File[] old = d.listFiles(); if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3_600_000) f.delete(); // (one shared a moment ago may still be on its way)
    File f = new File(d, name); try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
    return new Uri.Builder().scheme("content").authority(c.getPackageName() + ".lend").appendPath(name).build();
  }

  private File file(Uri u) throws FileNotFoundException {
    String n = u.getLastPathSegment(); File f = n == null ? null : new File(dir(getContext()), n);
    if (f == null || n.contains("/") || n.startsWith(".") || !f.isFile()) throw new FileNotFoundException(String.valueOf(u));
    return f;
  }

  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { String s = String.valueOf(u); return s.endsWith(".png") ? "image/png" : s.endsWith(".json") ? "application/json" : "application/octet-stream"; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] want, String where, String[] args, String order) {
    File f; try { f = file(u); } catch (FileNotFoundException e) { return null; }
    if (want == null) want = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
    MatrixCursor c = new MatrixCursor(want, 1); Object[] row = new Object[want.length];
    for (int i = 0; i < want.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(want[i]) ? f.getName() : OpenableColumns.SIZE.equals(want[i]) ? (Object) f.length() : null;
    c.addRow(row); return c;
  }
  @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri u, ContentValues v, String w, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri u, String w, String[] a) { throw new UnsupportedOperationException(); }
}
