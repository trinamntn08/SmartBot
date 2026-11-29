package io.github.trinamntn08.smartbot;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.ProviderException;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class LegacyYouTubeKey {
    private static final String ALIAS = "smartbot-youtube-search";
    private static final String PLAINTEXT = "apiKey";
    private static final String ENCRYPTED = "encryptedApiKey";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private final SharedPreferences settings;

    LegacyYouTubeKey(Context context) {
        settings = context.getSharedPreferences("youtube-search", Context.MODE_PRIVATE);
    }

    void migrate() {
        if (settings.contains(PLAINTEXT)) read();
    }

    String read() {
        return read(settings);
    }

    private static synchronized String read(SharedPreferences settings) {
        String plaintext = settings.getString(PLAINTEXT, null);
        String encrypted = settings.getString(ENCRYPTED, null);
        if (plaintext == null && encrypted == null) return "";

        try {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore");
            store.load(null);
            SecretKey key = (SecretKey) store.getKey(ALIAS, null);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            if (plaintext != null) {
                if (key == null) key = createKey();
                cipher.init(Cipher.ENCRYPT_MODE, key);
                byte[] iv = cipher.getIV();
                if (iv.length != IV_BYTES) return "";
                byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.US_ASCII));
                byte[] record = ByteBuffer.allocate(iv.length + ciphertext.length).put(iv).put(ciphertext).array();
                boolean migrated = settings.edit().putString(ENCRYPTED, Base64.encodeToString(record, Base64.NO_WRAP))
                        .remove(PLAINTEXT).commit();
                return migrated ? plaintext : "";
            }

            if (key == null) return "";
            ByteBuffer record = ByteBuffer.wrap(Base64.decode(encrypted, Base64.NO_WRAP));
            if (record.remaining() < IV_BYTES + TAG_BITS / Byte.SIZE) return "";
            byte[] iv = new byte[IV_BYTES];
            record.get(iv);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            return new String(cipher.doFinal(record.array(), record.position(), record.remaining()), StandardCharsets.US_ASCII);
        } catch (GeneralSecurityException | IOException | IllegalArgumentException | ProviderException failure) {
            return "";
        }
    }

    private static SecretKey createKey() throws GeneralSecurityException {
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build());
        return generator.generateKey();
    }
}
