package io.github.pierre747.atsflasher;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Saving a file from the page (window.AtsFiles): the WebView cannot download a blob, so the page hands over
 * a flash backup in base64 chunks: begin(name), append(b64)..., finish(). Each call returns "" or an error.
 * The file goes to Downloads (Android 10+), or to the app's own Downloads folder on older phones.
 */
final class FilesBridge {
    private final Activity activity;
    private OutputStream out;
    private Uri uri;
    private String name;
    private String where;

    FilesBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public synchronized String begin(String fileName) {
        abort();
        name = fileName.replaceAll("[\\\\/:*?\"<>|]", "_");
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
                v.put(MediaStore.Downloads.IS_PENDING, 1);
                ContentResolver r = activity.getContentResolver();
                uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "Cannot create the file in Downloads";
                out = r.openOutputStream(uri);
                where = "Download/" + name;
            } else {
                File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) return "No storage available";
                File f = new File(dir, name);
                out = new FileOutputStream(f);
                where = f.getAbsolutePath();
            }
            return out == null ? "Cannot write the file" : "";
        } catch (IOException | RuntimeException e) {
            abort();
            return "Cannot write the file: " + e.getMessage();
        }
    }

    @JavascriptInterface
    public synchronized String append(String b64) {
        if (out == null) return "No file open";
        try {
            out.write(Base64.decode(b64, Base64.DEFAULT));
            return "";
        } catch (IOException | IllegalArgumentException e) {
            abort();
            return "Cannot write the file: " + e.getMessage();
        }
    }

    @JavascriptInterface
    public synchronized String finish() {
        if (out == null) return "No file open";
        try {
            out.close();
            out = null;
            if (uri != null) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.IS_PENDING, 0);
                activity.getContentResolver().update(uri, v, null, null);
            }
            final String msg = activity.getString(R.string.saved, where);
            activity.runOnUiThread(() -> Toast.makeText(activity, msg, Toast.LENGTH_LONG).show());
            uri = null;
            return "";
        } catch (IOException | RuntimeException e) {
            abort();
            return "Cannot write the file: " + e.getMessage();
        }
    }

    private void abort() {
        if (out != null) {
            try {
                out.close();
            } catch (IOException ignored) {
                /* nothing more to do */
            }
        }
        out = null;
        if (uri != null) activity.getContentResolver().delete(uri, null, null);
        uri = null;
    }
}
