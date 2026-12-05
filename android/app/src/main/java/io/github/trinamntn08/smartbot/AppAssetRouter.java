package io.github.trinamntn08.smartbot;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

final class AppAssetRouter {
    static final String ASSET_PATH = "/assets/";

    private final WebViewAssetLoader assetLoader;
    private final NewsFeed newsFeed;
    private final YouTubeSearch youtubeSearch;

    AppAssetRouter(WebViewAssetLoader assetLoader, NewsFeed newsFeed, YouTubeSearch youtubeSearch) {
        this.assetLoader = assetLoader;
        this.newsFeed = newsFeed;
        this.youtubeSearch = youtubeSearch;
    }

    WebResourceResponse intercept(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!isAppAsset(uri)) {
            if (PodcastDiscovery.isHostedRequest(uri) || isYouTubeResource(uri)
                    || ("GET".equals(request.getMethod()) && isRadioFranceStream(uri))) return null;
            String host = uri.getAuthority();
            if ("https".equals(uri.getScheme()) && ("www.canada.ca".equals(host) || "www.nasa.gov".equals(host)
                    || "science.nasa.gov".equals(host))) return null;
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        String youtubePath = ASSET_PATH + "api/youtube";
        if (youtubePath.equals(uri.getPath())) return youtubeSearch.read("", request);
        if ((youtubePath + "/search").equals(uri.getPath())) return youtubeSearch.read("search", request);
        if ((youtubePath + "/chart").equals(uri.getPath())) return youtubeSearch.read("chart", request);
        if ((ASSET_PATH + "api/audius/recommended").equals(uri.getPath())) return AudiusCatalog.read(request, false);
        if ((ASSET_PATH + "api/audius/search").equals(uri.getPath())) return AudiusCatalog.read(request, true);
        if ((ASSET_PATH + "api/markets/archive").equals(uri.getPath())) return MarketFeed.read(request);
        if ((ASSET_PATH + "api/markets/crypto").equals(uri.getPath())) return MarketFeed.crypto(request);
        if ((ASSET_PATH + "api/markets/vietnam").equals(uri.getPath())) return MarketFeed.vietnam(request);
        if ((ASSET_PATH + "api/markets/yahoo").equals(uri.getPath())) return MarketFeed.yahoo(request);
        if ((ASSET_PATH + "api/markets/euronext").equals(uri.getPath())) return MarketFeed.euronext(request);
        String podcastPath = ASSET_PATH + "api/podcasts/";
        if (uri.getEncodedPath().startsWith(podcastPath)) {
            return PodcastDiscovery.read(uri.getEncodedPath().substring(podcastPath.length()), request);
        }
        String feedPrefix = ASSET_PATH + "api/news/";
        if (uri.getEncodedPath().startsWith(feedPrefix)) {
            String id = uri.getEncodedQuery() == null ? uri.getEncodedPath().substring(feedPrefix.length()) : null;
            return newsFeed.readPublisher(id);
        }
        String tuoitrePrefix = ASSET_PATH + "api/tuoitre/";
        if (uri.getPath().startsWith(tuoitrePrefix)) {
            return NewsFeed.readTuoitre(uri.getPath().substring(tuoitrePrefix.length()));
        }
        if ((ASSET_PATH + "version.txt").equals(uri.getPath())) {
            return uncachedText("text/plain", BuildConfig.VERSION_NAME);
        }
        if ((ASSET_PATH + "sw.js").equals(uri.getPath())) {
            // The APK already supplies these files offline. Avoid caching them across APK updates.
            return uncachedText("text/javascript", "// SmartBot's Android assets are bundled with the app.");
        }
        return assetLoader.shouldInterceptRequest(uri);
    }

    private static WebResourceResponse uncachedText(String contentType, String text) {
        return new WebResourceResponse(contentType, "UTF-8", 200, "OK",
                Collections.singletonMap("Cache-Control", "no-store"),
                new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));
    }

    static boolean isAppAsset(Uri uri) {
        String path = uri.getPath();
        return "https".equals(uri.getScheme())
                && WebViewAssetLoader.DEFAULT_DOMAIN.equals(uri.getAuthority())
                && path != null && path.startsWith(ASSET_PATH);
    }

    private static boolean isYouTubeResource(Uri uri) {
        String host = uri.getHost();
        return "https".equals(uri.getScheme()) && uri.getUserInfo() == null && uri.getPort() == -1
                && host != null && ("www.youtube.com".equals(host) || host.endsWith(".googlevideo.com")
                        || host.endsWith(".ytimg.com") || host.endsWith(".ggpht.com")
                        || "www.gstatic.com".equals(host) || "fonts.gstatic.com".equals(host)
                        || "jnn-pa.googleapis.com".equals(host) || "www.google.com".equals(host)
                        || "googleads.g.doubleclick.net".equals(host) || "static.doubleclick.net".equals(host));
    }

    private static boolean isRadioFranceStream(Uri uri) {
        if (!"https".equals(uri.getScheme()) || !"icecast.radiofrance.fr".equals(uri.getEncodedAuthority())
                || uri.getEncodedQuery() != null || uri.getEncodedFragment() != null) return false;
        String path = uri.getEncodedPath();
        return "/franceinfo-midfi.mp3".equals(path) || "/franceinter-midfi.mp3".equals(path)
                || "/franceculture-midfi.mp3".equals(path);
    }
}
