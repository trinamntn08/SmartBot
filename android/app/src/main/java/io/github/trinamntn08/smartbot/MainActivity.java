package io.github.trinamntn08.smartbot;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Process;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final int OPEN_BOOK = 1;
    private static final int SAVE_BOOK = 2;
    private static final int MAX_EXPORT_MESSAGE_LENGTH = 300 * 1024;
    private static final String APP_ORIGIN = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String APP_URL = APP_ORIGIN + AppAssetRouter.ASSET_PATH + "index.html";

    private WebView webView;
    private PodcastBridge podcasts;
    private BookOcr bookOcr;
    private ValueCallback<Uri[]> selectedBook;
    private File pendingExport;
    private Intent exportIntent;
    private JavaScriptReplyProxy exportReply;

    @Override
    @SuppressWarnings("SetJavaScriptEnabled") // Top-level web content is bundled with SmartBot.
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout container = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 35) {
            container.setOnApplyWindowInsetsListener((view, insets) -> {
                int safeAreas = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime();
                Insets padding = insets.getInsets(safeAreas);
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return insets;
            });
        }

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler(AppAssetRouter.ASSET_PATH,
                        new WebViewAssetLoader.AssetsPathHandler(getApplicationContext()))
                .build();
        NewsFeed newsFeed = new NewsFeed(getAssets());
        AppAssetRouter appAssets = new AppAssetRouter(assetLoader, newsFeed, new YouTubeSearch(this));
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return appAssets.intercept(request);
            }
        });

        webView = new WebView(this);
        podcasts = new PodcastBridge(this, webView, APP_ORIGIN);
        bookOcr = new BookOcr(webView, APP_ORIGIN);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "SmartBotFiles",
                    Collections.singleton("https://" + WebViewAssetLoader.DEFAULT_DOMAIN),
                    (view, message, origin, isMainFrame, reply) -> {
                        if (isMainFrame) chooseExport(message.getData(), reply);
                    });
        }
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams parameters) {
                return chooseBook(callback);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return appAssets.intercept(request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (AppAssetRouter.isAppAsset(uri)) return false;
                if (!request.isForMainFrame() && (isSpotifyPlaylistEmbed(uri) || isYouTubeEmbed(uri))) return false;
                boolean musicService = uri.getPort() == -1 && uri.getUserInfo() == null && isMusicService(uri.getHost());
                if (request.isForMainFrame() && request.hasGesture() && "https".equals(uri.getScheme())
                        && (musicService || isPublisher(uri.getAuthority()) || newsFeed.isPublisher(uri.getAuthority())
                        || isMarketSource(uri) || isGoogleSearch(uri) || isYouTubeLink(uri))) {
                    try {
                        Intent article = new Intent(Intent.ACTION_VIEW, uri);
                        if (!musicService) {
                            Bundle extras = new Bundle();
                            extras.putBinder("android.support.customtabs.extra.SESSION", null);
                            article.putExtras(extras);
                        }
                        startActivity(article);
                    } catch (ActivityNotFoundException error) {
                        Toast.makeText(MainActivity.this, "No browser available", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });

        container.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(container);
        String playbackRoute = playbackRoute(getIntent());
        if (playbackRoute != null || savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(APP_URL + (playbackRoute == null ? "" : playbackRoute));
        }
    }

    private static boolean isMusicService(String host) {
        return "open.spotify.com".equals(host) || "music.apple.com".equals(host)
                || "music.youtube.com".equals(host) || "www.deezer.com".equals(host)
                || "soundcloud.com".equals(host) || "audius.co".equals(host);
    }

    private static boolean isSpotifyPlaylistEmbed(Uri uri) {
        String path = uri.getEncodedPath();
        return "https".equals(uri.getScheme()) && "open.spotify.com".equals(uri.getEncodedAuthority())
                && path != null && path.matches("/embed/playlist/[A-Za-z0-9]{22}");
    }

    private static boolean isYouTubeEmbed(Uri uri) {
        String path = uri.getEncodedPath();
        return "https".equals(uri.getScheme()) && "www.youtube.com".equals(uri.getEncodedAuthority())
                && path != null && path.matches("/embed/[A-Za-z0-9_-]{11}");
    }

    private static boolean isYouTubeLink(Uri uri) {
        String host = uri.getEncodedAuthority();
        String path = uri.getEncodedPath();
        return ("www.youtube.com".equals(host) && ("/watch".equals(path) || "/t/terms".equals(path)))
                || ("policies.google.com".equals(host) && "/privacy".equals(path))
                || ("console.cloud.google.com".equals(host) && "/apis/credentials".equals(path));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String route = playbackRoute(intent);
        if (route != null) webView.loadUrl(APP_URL + route);
    }

    private static String playbackRoute(Intent intent) {
        if (PodcastPlaybackService.OPEN_TRACKS.equals(intent.getAction())) return "#tracks";
        if (PodcastPlaybackService.OPEN_RADIO.equals(intent.getAction())) return "#radio";
        if (PodcastPlaybackService.OPEN_MUSIC.equals(intent.getAction())) return "#music";
        return null;
    }

    @SuppressWarnings("deprecation")
    private boolean chooseBook(ValueCallback<Uri[]> callback) {
        if (selectedBook != null) return false;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"text/plain", "application/pdf"})
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            selectedBook = callback;
            startActivityForResult(intent, OPEN_BOOK);
            return true;
        } catch (ActivityNotFoundException error) {
            selectedBook = null;
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private void chooseExport(String payload, JavaScriptReplyProxy reply) {
        if (exportReply != null || payload == null || payload.length() > MAX_EXPORT_MESSAGE_LENGTH) {
            reply.postMessage("failed");
            return;
        }
        try {
            JSONObject message = new JSONObject(payload);
            switch (message.getString("action")) {
                case "begin":
                    clearPendingExport();
                    String type = message.getString("type");
                    if (!"application/pdf".equals(type) && !"application/epub+zip".equals(type)) {
                        throw new JSONException("Unsupported export format");
                    }
                    pendingExport = File.createTempFile("book-export-", ".tmp", getCacheDir());
                    exportIntent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(type)
                            .putExtra(Intent.EXTRA_TITLE, message.getString("name"));
                    break;
                case "append":
                    if (pendingExport == null) throw new IOException("Missing export");
                    try (OutputStream output = new FileOutputStream(pendingExport, true)) {
                        output.write(Base64.decode(message.getString("data"), Base64.DEFAULT));
                    }
                    break;
                case "save":
                    if (exportIntent == null) throw new IOException("Missing export");
                    startActivityForResult(exportIntent, SAVE_BOOK);
                    exportReply = reply;
                    return;
                case "abort":
                    clearPendingExport();
                    return;
                default:
                    throw new JSONException("Unknown export action");
            }
            reply.postMessage("ready");
        } catch (JSONException | IOException | IllegalArgumentException | ActivityNotFoundException error) {
            clearPendingExport();
            reply.postMessage("failed");
        }
    }

    private void clearPendingExport() {
        if (pendingExport != null) pendingExport.delete();
        pendingExport = null;
        exportIntent = null;
    }

    private void finishExport(int resultCode, Intent data) {
        if (exportReply == null) return;
        Uri file = resultCode == RESULT_OK && data != null ? data.getData() : null;
        JavaScriptReplyProxy reply = exportReply;
        if (file == null || !"content".equals(file.getScheme())) {
            clearPendingExport();
            exportReply = null;
            reply.postMessage("cancelled");
            return;
        }
        File source = pendingExport;
        pendingExport = null;
        exportIntent = null;
        new Thread(() -> {
            String outcome = "saved";
            try (FileInputStream input = new FileInputStream(source);
                 OutputStream output = getContentResolver().openOutputStream(file, "wt")) {
                if (output == null) throw new IOException("Could not open destination");
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            } catch (IOException | SecurityException error) {
                outcome = "failed";
            } finally {
                source.delete();
            }
            String result = outcome;
            runOnUiThread(() -> {
                exportReply = null;
                if (!isDestroyed()) reply.postMessage(result);
            });
        }, "book-export").start();
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SAVE_BOOK) {
            finishExport(resultCode, data);
            return;
        }
        if (requestCode != OPEN_BOOK || selectedBook == null) return;

        ValueCallback<Uri[]> callback = selectedBook;
        selectedBook = null;
        Uri file = resultCode == RESULT_OK && data != null ? data.getData() : null;
        boolean readable = file != null && "content".equals(file.getScheme())
                && checkUriPermission(file, Process.myPid(), Process.myUid(),
                        Intent.FLAG_GRANT_READ_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED;
        callback.onReceiveValue(readable ? new Uri[]{file} : null);
    }

    private static boolean isPublisher(String host) {
        return "www.canada.ca".equals(host) || "science.nasa.gov".equals(host)
                || "www.nasa.gov".equals(host) || "tuoitre.vn".equals(host);
    }

    private static boolean isGoogleSearch(Uri uri) {
        return "www.google.com".equals(uri.getAuthority()) && "/search".equals(uri.getPath());
    }

    private static boolean isMarketSource(Uri uri) {
        String path = uri.getPath();
        return ("www.tradingview.com".equals(uri.getAuthority()) && path != null && path.startsWith("/symbols/"))
                || ("www.dolthub.com".equals(uri.getAuthority()) && "/repositories/post-no-preference/stocks".equals(path))
                || ("github.com".equals(uri.getAuthority()) && ("/Johnbrick123/sp500-data".equals(path)
                    || "/daniegitx1/btc-price-history".equals(path) || "/akpasz/btc-data".equals(path)))
                || ("www.bitstamp.net".equals(uri.getAuthority()) && "/api/".equals(path))
                || ("www.dnse.com.vn".equals(uri.getAuthority()) && "/".equals(path))
                || ("live.euronext.com".equals(uri.getAuthority()) && path != null
                    && path.matches("/en/product/(equities|indices)/[A-Z]{2}[A-Z0-9]{9}[0-9]-(XPAR|XAMS|XBRU|XLIS)"))
                || ("finance.yahoo.com".equals(uri.getAuthority()) && path != null
                    && path.matches("/quote/((EUR|GBP|JPY|AUD)?VND=X|GC=F)/history/"))
                || "www.alphavantage.co".equals(uri.getAuthority());
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        podcasts.close();
        bookOcr.close();
        clearPendingExport();
        if (selectedBook != null) selectedBook.onReceiveValue(null);
        ((FrameLayout) webView.getParent()).removeView(webView);
        webView.destroy();
        super.onDestroy();
    }
}
