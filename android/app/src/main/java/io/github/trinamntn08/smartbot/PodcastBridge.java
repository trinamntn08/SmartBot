package io.github.trinamntn08.smartbot;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;

import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.common.util.concurrent.ListenableFuture;

import org.json.JSONException;
import org.json.JSONObject;

import java.net.URI;
import java.util.Collections;
import java.util.UUID;
import java.util.concurrent.ExecutionException;

@OptIn(markerClass = UnstableApi.class)
final class PodcastBridge {
    private final Activity activity;
    private ListenableFuture<MediaController> connection;
    private JavaScriptReplyProxy playbackReply;
    private boolean closed;

    PodcastBridge(Activity activity, WebView webView, String appOrigin) {
        this.activity = activity;
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "SmartBotPodcasts", Collections.singleton(appOrigin),
                    (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame && appOrigin.equals(origin.toString())) receive(message.getData(), reply);
                    });
        }
    }

    private void receive(String data, JavaScriptReplyProxy reply) {
        if (closed || data == null || data.length() > 12_000) return;
        JSONObject request;
        try {
            request = new JSONObject(data);
        } catch (JSONException ignored) {
            return;
        }
        int requestId = request.optInt("requestId");
        String action = request.optString("action");
        String source = request.optString("source");
        boolean audius = "audius".equals(source);
        boolean radio = "radio".equals(source);
        try {
            if ("configuration".equals(action)) {
                respond(reply, requestId, BuildConfig.PODCAST_API, null);
                return;
            }
            if ("activity".equals(action)) {
                String date = request.getString("date");
                if (!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new IllegalArgumentException("Invalid activity date");
                respond(reply, requestId, PodcastActivityLog.read(activity, date), null);
                return;
            }
            if ("publisher".equals(action)) {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, httpsUri(request.getString("url")))
                        .addCategory(Intent.CATEGORY_BROWSABLE));
                respond(reply, requestId, null, null);
                return;
            }
            boolean connecting = connection == null;
            boolean stateOnly = radio || audius ? !"play".equals(action) : "state".equals(action) || "pause".equals(action);
            if (connecting && !PodcastPlaybackService.isRunning() && stateOnly) {
                respond(reply, requestId, radio || audius ? null : PodcastPlaybackService.last(activity), null);
                return;
            }
            playbackReply = reply;
            if (connecting) {
                SessionToken token = new SessionToken(activity, new ComponentName(activity, PodcastPlaybackService.class));
                connection = new MediaController.Builder(activity, token).buildAsync();
            }
            ListenableFuture<MediaController> pending = connection;
            pending.addListener(() -> {
                if (closed || connection != pending) return;
                try {
                    MediaController controller = pending.get();
                    if (connecting) {
                        controller.addListener(new Player.Listener() {
                            @Override
                            public void onEvents(Player player, Player.Events events) {
                                if (closed || connection != pending) return;
                                try {
                                    // Request ID zero carries unsolicited playback changes.
                                    respond(playbackReply, 0, snapshot(player).put("audius", audiusSnapshot(player))
                                            .put("radio", radioSnapshot(player)), null);
                                } catch (JSONException ignored) {
                                    // The next state request can recover the player display.
                                }
                            }
                        });
                    }
                    JSONObject state;
                    if (radio) {
                        controlRadio(controller, action, request);
                        state = radioSnapshot(controller);
                    } else if (audius) {
                        controlAudius(controller, action, request);
                        state = audiusSnapshot(controller);
                    } else {
                        control(controller, action, request);
                        state = snapshot(controller);
                    }
                    respond(reply, requestId, state, null);
                } catch (InterruptedException error) {
                    Thread.currentThread().interrupt();
                    respond(reply, requestId, null, "The Android player was interrupted. Try again.");
                } catch (ExecutionException error) {
                    connection = null;
                    respond(reply, requestId, null, "The Android player could not start. Try again.");
                } catch (JSONException | IllegalArgumentException | IllegalStateException error) {
                    String item = radio ? "station" : audius ? "track" : "episode";
                    respond(reply, requestId, null, "The Android player could not load that " + item + ".");
                }
            }, activity::runOnUiThread);
        } catch (RuntimeException | JSONException error) {
            respond(reply, requestId, null, "publisher".equals(action)
                    ? "The publisher page could not be opened." : "The Android player could not start. Try again.");
        }
    }

    private void control(MediaController controller, String action, JSONObject request) throws JSONException {
        MediaItem current = controller.getCurrentMediaItem();
        if (current != null && !PodcastPlaybackService.isPodcast(current) && !"play".equals(action)) return;
        switch (action) {
            case "state":
                return;
            case "play":
                JSONObject episode = request.getJSONObject("episode");
                String id = episode.getString("id");
                String title = episode.getString("title");
                String publisher = episode.optString("publisher");
                Uri uri = httpsUri(episode.getString("audioUrl"));
                if (id.isEmpty() || id.length() > 2200 || title.isEmpty() || title.length() > 300 || publisher.length() > 300) {
                    throw new IllegalArgumentException("Invalid episode metadata");
                }
                if (current == null || !current.mediaId.equals(id) || !uri.equals(current.requestMetadata.mediaUri)) {
                    MediaMetadata metadata = new MediaMetadata.Builder().setTitle(title).setArtist(publisher).build();
                    MediaItem item = new MediaItem.Builder().setMediaId(id).setUri(uri).setMediaMetadata(metadata)
                            .setRequestMetadata(new MediaItem.RequestMetadata.Builder().setMediaUri(uri).build()).build();
                    long savedPosition = Math.round(PodcastPlaybackService.position(activity, id) * 1000);
                    controller.setMediaItem(item, savedPosition);
                }
                resume(controller);
                return;
            case "resume":
                resume(controller);
                return;
            case "pause":
                controller.pause();
                return;
            case "back":
                if (controller.isCurrentMediaItemSeekable()) controller.seekBack();
                return;
            case "forward":
                if (controller.isCurrentMediaItemSeekable()) controller.seekForward();
                return;
            case "speed":
                double rate = request.getDouble("rate");
                if (!Double.isFinite(rate) || rate < 0.25 || rate > 4) {
                    throw new IllegalArgumentException("Invalid playback speed");
                }
                controller.setPlaybackSpeed((float) rate);
                return;
            case "seek":
                seek(controller, request.getDouble("position"));
                return;
            default:
                throw new IllegalArgumentException("Unknown player action");
        }
    }

    private static void controlRadio(MediaController controller, String action, JSONObject request) throws JSONException {
        switch (action) {
            case "state":
                return;
            case "play":
                JSONObject station = request.getJSONObject("station");
                String name = station.getString("name");
                Uri uri = httpsUri(station.getString("url"));
                if (name.trim().isEmpty() || name.length() > 100) throw new IllegalArgumentException("Invalid station name");
                MediaMetadata metadata = new MediaMetadata.Builder().setTitle(name)
                        .setMediaType(MediaMetadata.MEDIA_TYPE_RADIO_STATION).build();
                MediaItem item = new MediaItem.Builder().setMediaId("radio:" + UUID.randomUUID())
                        .setUri(uri).setMediaMetadata(metadata)
                        .setRequestMetadata(new MediaItem.RequestMetadata.Builder().setMediaUri(uri).build()).build();
                controller.setMediaItem(item);
                resume(controller);
                return;
            case "stop":
                if (RadioPlayback.isRadio(controller.getCurrentMediaItem())) {
                    controller.stop();
                    controller.clearMediaItems();
                }
                return;
            default:
                throw new IllegalArgumentException("Unknown radio action");
        }
    }

    private static void controlAudius(MediaController controller, String action, JSONObject request) throws JSONException {
        MediaItem current = controller.getCurrentMediaItem();
        if ("play".equals(action)) {
            MediaItem item = audiusItem(request.getJSONObject("track"));
            if (!PodcastPlaybackService.isAudius(current) || !current.mediaId.equals(item.mediaId)) {
                controller.setMediaItem(item);
            }
            resume(controller);
            return;
        }
        if (!PodcastPlaybackService.isAudius(current)) return;
        switch (action) {
            case "state":
                return;
            case "resume":
                resume(controller);
                return;
            case "pause":
                controller.pause();
                return;
            case "seek":
                seek(controller, request.getDouble("position"));
                return;
            case "stop":
                controller.stop();
                controller.clearMediaItems();
                return;
            default:
                throw new IllegalArgumentException("Unknown Audius action");
        }
    }

    private static MediaItem audiusItem(JSONObject track) throws JSONException {
        String id = track.getString("id");
        String title = track.getString("title");
        String artist = track.getString("artist");
        Uri page = httpsUri(track.getString("page"));
        String path = page.getEncodedPath();
        if (!id.matches("[A-Za-z0-9]{1,32}") || title.isEmpty() || title.length() > 300
                || artist.isEmpty() || artist.length() > 300 || !"audius.co".equals(page.getHost())
                || path == null || !path.matches("/[^/]+/[^/]+")) {
            throw new IllegalArgumentException("Invalid Audius track");
        }
        MediaMetadata metadata = new MediaMetadata.Builder().setTitle(title).setArtist(artist)
                .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC).build();
        return new MediaItem.Builder().setMediaId("audius:" + id).setMediaMetadata(metadata)
                .setUri("https://api.audius.co/v1/tracks/" + id + "/stream?app_name=SmartBot")
                .setMimeType("audio/mpeg")
                .setRequestMetadata(new MediaItem.RequestMetadata.Builder().setMediaUri(page).build()).build();
    }

    private static void seek(MediaController controller, double position) {
        long duration = controller.getDuration();
        if (Double.isFinite(position) && duration > 0 && controller.isCurrentMediaItemSeekable()) {
            controller.seekTo(Math.min(duration, Math.max(0, Math.round(position * 1000))));
        }
    }

    private static void resume(MediaController controller) {
        if (controller.getPlaybackState() == Player.STATE_IDLE) controller.prepare();
        if (controller.getPlaybackState() == Player.STATE_ENDED) controller.seekTo(0);
        controller.play();
    }

    private JSONObject snapshot(Player controller) throws JSONException {
        MediaItem current = controller.getCurrentMediaItem();
        if (!PodcastPlaybackService.isPodcast(current)) {
            JSONObject last = PodcastPlaybackService.last(activity);
            return last == null ? new JSONObject() : last;
        }
        return playbackState(controller, "episode").put("active", true)
                .put("episode", PodcastPlaybackService.episode(current))
                .put("rate", Double.parseDouble(Float.toString(controller.getPlaybackParameters().speed)));
    }

    private static JSONObject audiusSnapshot(Player controller) throws JSONException {
        MediaItem current = controller.getCurrentMediaItem();
        if (!PodcastPlaybackService.isAudius(current)) return null;
        JSONObject track = new JSONObject().put("id", current.mediaId.substring("audius:".length()))
                .put("title", current.mediaMetadata.title).put("artist", current.mediaMetadata.artist)
                .put("page", current.requestMetadata.mediaUri.toString());
        return playbackState(controller, "track").put("track", track);
    }

    private static JSONObject radioSnapshot(Player controller) throws JSONException {
        MediaItem current = controller.getCurrentMediaItem();
        if (!RadioPlayback.isRadio(current)) return null;
        Uri primary = current.requestMetadata.mediaUri;
        if (primary == null) return null;
        JSONObject station = new JSONObject().put("name", current.mediaMetadata.title)
                .put("url", primary.toString());
        int state = controller.getPlaybackState();
        String status;
        if (controller.isPlaying()) status = "live";
        else if (controller.getPlayWhenReady()) status = "buffering";
        else if (state == Player.STATE_IDLE || state == Player.STATE_ENDED) status = "unavailable";
        else status = "paused";
        return new JSONObject().put("station", station).put("status", status);
    }

    private static JSONObject playbackState(Player controller, String item) throws JSONException {
        int state = controller.getPlaybackState();
        long duration = controller.getDuration();
        boolean playing = controller.getPlayWhenReady() && state != Player.STATE_ENDED && state != Player.STATE_IDLE;
        return new JSONObject()
                .put("position", Math.max(0, controller.getCurrentPosition()) / 1000.0)
                .put("duration", duration == C.TIME_UNSET ? 0 : duration / 1000.0)
                .put("seekable", controller.isCurrentMediaItemSeekable())
                .put("playing", playing).put("buffering", playing && state == Player.STATE_BUFFERING)
                .put("ended", state == Player.STATE_ENDED).put("error", controller.getPlayerError() == null
                        ? "" : "This " + item + " could not play. Check your connection and retry.");
    }

    private static Uri httpsUri(String value) {
        URI uri = URI.create(value);
        if (value.length() > 2048 || !"https".equals(uri.getScheme()) || uri.getHost() == null
                || uri.getUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) {
            throw new IllegalArgumentException("A public HTTPS link is required");
        }
        return Uri.parse(value);
    }

    private static void respond(JavaScriptReplyProxy reply, int requestId, Object value, String error) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        try {
            JSONObject message = new JSONObject().put("requestId", requestId)
                    .put("value", value == null ? JSONObject.NULL : value).put("error", error);
            reply.postMessage(message.toString());
        } catch (JSONException | IllegalStateException ignored) {
            // The original page may have closed before the player connected.
        }
    }

    void close() {
        closed = true;
        if (connection != null) MediaController.releaseFuture(connection);
    }
}
