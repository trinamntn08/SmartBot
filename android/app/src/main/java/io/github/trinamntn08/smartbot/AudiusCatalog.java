package io.github.trinamntn08.smartbot;

import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;

final class AudiusCatalog {
    private static final HttpUrl TRACKS = HttpUrl.get("https://api.audius.co/v1/tracks");
    private static final int MAX_BYTES = 1024 * 1024;
    private static final OkHttpClient CLIENT = new OkHttpClient.Builder()
            .followRedirects(false).callTimeout(10, TimeUnit.SECONDS).build();

    static WebResourceResponse read(WebResourceRequest request, boolean search) {
        if (!"GET".equals(request.getMethod())) return response(405, "Method Not Allowed", new byte[0]);
        HttpUrl.Builder source = TRACKS.newBuilder().addPathSegment(search ? "search" : "recommended")
                .addQueryParameter("app_name", "SmartBot").addQueryParameter("limit", "20");
        if (search) {
            String query = request.getUrl().getQueryParameter("query");
            if (query == null || query.trim().isEmpty() || query.length() > 120) {
                return response(400, "Bad Request", new byte[0]);
            }
            source.addQueryParameter("query", query.trim());
        }
        Request upstream = new Request.Builder().url(source.build()).header("Accept", "application/json").build();
        try (Response result = CLIENT.newCall(upstream).execute()) {
            ResponseBody body = result.body();
            if (result.code() == 429) return response(429, "Too Many Requests", new byte[0]);
            if (result.isSuccessful() && body != null && !body.source().request(MAX_BYTES + 1L)) {
                return response(200, "OK", body.source().readByteArray());
            }
        } catch (IOException ignored) {
            // The Music screen offers a retry for an unavailable catalog.
        }
        return response(502, "Bad Gateway", new byte[0]);
    }

    private static WebResourceResponse response(int status, String reason, byte[] body) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        return new WebResourceResponse("application/json", "UTF-8", status, reason,
                headers, new ByteArrayInputStream(body));
    }
}
