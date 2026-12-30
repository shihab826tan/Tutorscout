package app.tutorscout.mobile;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int MAX_SHARED_TEXT_LENGTH = 4000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    private void handleShareIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        if (!Intent.ACTION_SEND.equals(action) || type == null || !type.startsWith("text/")) {
            return;
        }

        String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (sharedText == null) return;
        String trimmed = sharedText.trim();
        if (trimmed.isEmpty()) return;
        if (trimmed.length() > MAX_SHARED_TEXT_LENGTH) {
            trimmed = trimmed.substring(0, MAX_SHARED_TEXT_LENGTH);
        }

        if (getBridge() == null || getBridge().getWebView() == null) return;
        String baseUrl = getBridge().getServerUrl();
        if (baseUrl == null || baseUrl.isEmpty()) return;

        String targetUrl = baseUrl.replaceAll("/+$", "") + "/?shared_post=" + Uri.encode(trimmed);
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(targetUrl));
    }
}
