package com.canberravision.prishashopper;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity {
  private static final String GAME_URL = "https://vibhvesh.github.io/sanketptt/sanket-game/";
  private static final String FALLBACK_GAME_URL = "https://sanketptt.com/sanket-game/";
  private static final int MIC_REQUEST = 710;
  private WebView web;
  private boolean triedFallback;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    Window window = getWindow();
    window.setStatusBarColor(Color.rgb(18, 52, 90));
    window.setNavigationBarColor(Color.rgb(18, 52, 90));
    web = new WebView(this);
    setContentView(web);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(true);
    web.addJavascriptInterface(new ShareBridge(), "AndroidBridge");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (isAllowedGameHost(uri)) return false;
        try {
          startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
        }
        return true;
      }

      @Override
      public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (request != null && request.isForMainFrame() && !triedFallback) {
          triedFallback = true;
          view.loadUrl(FALLBACK_GAME_URL);
        }
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override
      @Override
      public boolean onJsAlert(WebView view, String url, String message, android.webkit.JsResult result) {
        new android.app.AlertDialog.Builder(MainActivity.this)
            .setMessage(message)
            .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
            .setOnCancelListener(dialog -> result.cancel())
            .show();
        return true;
      }

      @Override
      public void onPermissionRequest(PermissionRequest request) {
        boolean allowedOrigin = request.getOrigin() != null && isAllowedOrigin(request.getOrigin().toString());
        boolean micGranted = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        if (allowedOrigin && micGranted) {
          runOnUiThread(() -> request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }));
        } else {
          runOnUiThread(request::deny);
        }
      }
    });
    if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC_REQUEST);
    } else {
      loadGame(state);
    }
  }

  private boolean isAllowedGameHost(Uri uri) {
    if (uri == null || !"https".equals(uri.getScheme())) return false;
    String host = uri.getHost();
    return "vibhvesh.github.io".equals(host) || "sanketptt.com".equals(host) || "www.sanketptt.com".equals(host);
  }

  private boolean isAllowedOrigin(String origin) {
    return "https://vibhvesh.github.io".equals(origin)
        || "https://sanketptt.com".equals(origin)
        || "https://www.sanketptt.com".equals(origin);
  }

  private void loadGame(Bundle state) {
    if (state != null) web.restoreState(state);
    else web.loadUrl(GAME_URL);
  }

  @Override
  public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode != MIC_REQUEST) return;
    if (grantResults.length == 0 || grantResults[0] != PackageManager.PERMISSION_GRANTED) {
      Toast.makeText(this, "Microphone access is needed for voice shopping.", Toast.LENGTH_LONG).show();
    }
    loadGame(null);
  }

  private Uri savePng(String data) throws Exception {
    byte[] bytes = Base64.decode(data, Base64.DEFAULT);
    String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
    ContentValues values = new ContentValues();
    values.put(MediaStore.Images.Media.DISPLAY_NAME, "Prisha_Shopper_Report_" + stamp + ".png");
    values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
    values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Prisha Shopper");
    values.put(MediaStore.Images.Media.IS_PENDING, 1);
    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
    if (uri == null) throw new IllegalStateException("Image save failed");
    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
      out.write(bytes);
    }
    values.clear();
    values.put(MediaStore.Images.Media.IS_PENDING, 0);
    getContentResolver().update(uri, values, null, null);
    return uri;
  }

  public class ShareBridge {
    @JavascriptInterface
    public void saveReportImage(String base64) {
      try {
        savePng(base64);
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Report saved in Pictures / Prisha Shopper", Toast.LENGTH_LONG).show());
      } catch (Exception error) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save report image", Toast.LENGTH_LONG).show());
      }
    }

    @JavascriptInterface
    public void shareReportImage(String base64, String caption) {
      try {
        Uri uri = savePng(base64);
        runOnUiThread(() -> {
          Intent intent = new Intent(Intent.ACTION_SEND);
          intent.setType("image/png");
          intent.putExtra(Intent.EXTRA_STREAM, uri);
          intent.putExtra(Intent.EXTRA_TEXT, caption);
          intent.setClipData(android.content.ClipData.newUri(getContentResolver(), "Prisha Shopper report", uri));
          intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          startActivity(Intent.createChooser(intent, "Share Prisha's shopping report"));
        });
      } catch (Exception error) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not share report image", Toast.LENGTH_LONG).show());
      }
    }
  }

  @Override
  protected void onSaveInstanceState(Bundle state) {
    super.onSaveInstanceState(state);
    web.saveState(state);
  }

  @Override
  public void onBackPressed() {
    if (web != null && web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }

  @Override
  protected void onDestroy() {
    if (web != null) web.destroy();
    super.onDestroy();
  }
}
