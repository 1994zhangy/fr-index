package io.github.zhangy1994.beforethesea;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public final class GameActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private static final int OPEN = 10, SAVE = 11;
    private WebView game;
    private ValueCallback<Uri[]> chooser;
    private byte[] pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        setContentView(game);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        game.setBackgroundColor(0xff082e34);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                return !HOME.equals(r.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
                if (r.isForMainFrame() && HOME.equals(r.getUrl().toString())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
                } catch (RuntimeException e) {
                    chooser.onReceiveValue(null);
                    chooser = null;
                    error();
                }
                return true;
            }
        });
        game.addJavascriptInterface(new Exporter(), "SeaExport");
        game.loadUrl(HOME);
    }

    private void error() { Toast.makeText(this, "无法读写文件，请重试", Toast.LENGTH_SHORT).show(); }

    public final class Exporter {
        @JavascriptInterface public void save(String ext, String data) {
            if (data == null || data.length() > 10000000 || !("json".equals(ext) || "png".equals(ext))) return;
            runOnUiThread(() -> {
                if (pending != null || isFinishing() || isDestroyed()) return;
                try {
                    pending = Base64.decode(data, Base64.DEFAULT);
                    Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("png".equals(ext) ? "image/png" : "application/json")
                        .putExtra(Intent.EXTRA_TITLE, "渡海之前-" + System.currentTimeMillis() + "." + ext);
                    startActivityForResult(save, SAVE);
                } catch (RuntimeException e) { pending = null; error(); }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == OPEN && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        } else if (request == SAVE && pending != null) {
            byte[] bytes = pending;
            pending = null;
            if (uri == null) return;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(bytes);
                } catch (IOException | RuntimeException e) { runOnUiThread(this::error); }
            }).start();
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override protected void onPause() { game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); game.onResume(); }
    @Override protected void onDestroy() { game.destroy(); super.onDestroy(); }
}
