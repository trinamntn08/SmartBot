package io.github.trinamntn08.smartbot;

import android.net.Uri;
import android.os.Handler;

import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;

@OptIn(markerClass = UnstableApi.class)
final class RadioPlayback implements Player.Listener {
    private static final long STARTUP_TIMEOUT_MS = 15_000;
    private static final long BUFFERING_TIMEOUT_MS = 4_000;
    private static final long STABLE_PLAYBACK_MS = 30_000;
    private static final long[] RETRY_DELAYS_MS = {1_000, 2_000, 4_000};

    private final Player player;
    private final Handler handler;
    private final Runnable timeout = this::scheduleReconnect;
    private final Runnable reconnect = this::reconnect;
    private String stationId;
    private int retries;
    private long playingFrom = C.TIME_UNSET;
    private boolean playedAttempt;
    private boolean waiting;
    private boolean reconnecting;

    RadioPlayback(Player player, Handler handler) {
        this.player = player;
        this.handler = handler;
    }

    static boolean isRadio(MediaItem item) {
        return item != null && item.mediaId.startsWith("radio:")
                && Integer.valueOf(MediaMetadata.MEDIA_TYPE_RADIO_STATION).equals(item.mediaMetadata.mediaType);
    }

    @Override
    public void onEvents(Player player, Player.Events events) {
        MediaItem item = player.getCurrentMediaItem();
        String current = isRadio(item) ? item.mediaId : null;
        if (stationId == null && current == null) return;
        if (stationId == null || !stationId.equals(current)) {
            cancelRecovery();
            stationId = current;
            retries = 0;
            playingFrom = C.TIME_UNSET;
            playedAttempt = false;
        }
        if (stationId == null) return;

        if (player.isPlaying()) {
            cancelRecovery();
            playedAttempt = true;
            if (playingFrom == C.TIME_UNSET) playingFrom = player.getCurrentPosition();
            return;
        }
        if (playingFrom != C.TIME_UNSET && player.getCurrentPosition() - playingFrom >= STABLE_PLAYBACK_MS) {
            retries = 0;
        }
        playingFrom = C.TIME_UNSET;
        if (!player.getPlayWhenReady() || player.getPlaybackSuppressionReason() != Player.PLAYBACK_SUPPRESSION_REASON_NONE) {
            cancelRecovery();
            return;
        }
        if (player.getPlayerError() != null || player.getPlaybackState() == Player.STATE_ENDED) {
            scheduleReconnect();
        } else if (player.getPlaybackState() == Player.STATE_BUFFERING && !waiting && !reconnecting) {
            waiting = true;
            handler.postDelayed(timeout, playedAttempt ? BUFFERING_TIMEOUT_MS : STARTUP_TIMEOUT_MS);
        }
    }

    private boolean shouldReconnect() {
        MediaItem item = player.getCurrentMediaItem();
        return item != null && item.mediaId.equals(stationId) && player.getPlayWhenReady()
                && !player.isPlaying() && player.getPlaybackSuppressionReason() == Player.PLAYBACK_SUPPRESSION_REASON_NONE;
    }

    private void scheduleReconnect() {
        handler.removeCallbacks(timeout);
        waiting = false;
        if (reconnecting || !shouldReconnect()) return;
        if (retries == RETRY_DELAYS_MS.length) {
            player.pause();
            player.stop();
            return;
        }
        reconnecting = true;
        handler.postDelayed(reconnect, RETRY_DELAYS_MS[retries++]);
    }

    private void reconnect() {
        reconnecting = false;
        if (!shouldReconnect()) return;
        MediaItem current = player.getCurrentMediaItem();
        Uri primary = current.requestMetadata.mediaUri;
        Uri retryUri = primary;
        if (primary != null && AppAssetRouter.isRadioFranceStream(primary)) {
            retryUri = Uri.parse(primary.toString().replace("-midfi.mp3", "-lofi.mp3"));
        }
        if (retryUri == null) return;
        playedAttempt = false;
        // Start a fresh request at the live edge instead of seeking into the old connection.
        player.setMediaItem(current.buildUpon().setUri(retryUri).build());
        player.prepare();
    }

    void cancelRecovery() {
        handler.removeCallbacks(timeout);
        handler.removeCallbacks(reconnect);
        waiting = false;
        reconnecting = false;
    }
}
