package com.atlas.shift;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowInsets;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Button;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

public class MainActivity extends Activity {
    private WebView webView;
    private android.webkit.ValueCallback<Uri[]> fileChooserCallback;
    private WebViewAssetLoader assetLoader;
    private View errorSurface;
    private static final int FILE_CHOOSER_REQUEST = 4107;
    private static final String APP_URL =
        "https://appassets.androidplatform.net/assets/www/index.html";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(23, 26, 77));
        getWindow().setNavigationBarColor(Color.rgb(10, 12, 17));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(10, 12, 17));

        // Apps targeting SDK 35 draw edge-to-edge on Android 15+.
        // Keep WebView content out from under the status/navigation bars and cutouts.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            webView.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safeInsets = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                );
                view.setPadding(
                    safeInsets.left,
                    safeInsets.top,
                    safeInsets.right,
                    safeInsets.bottom
                );
                return insets;
            });
        } else {
            webView.setFitsSystemWindows(true);
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        // Keep the back/forward in-app history so popstate routes work correctly.
        settings.setSupportZoom(false);

        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            // A failed asset load must never leave a silent white screen: surface it
            // with a recoverable "reload" button instead of crashing or going blank.
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                if (request.isForMainFrame()) {
                    showErrorSurface();
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleExternalUrl(request.getUrl());
            }

            // Android 6 (API 23) calls the String overload; keep native call/SMS
            // handoff working on every supported Android version.
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleExternalUrl(Uri.parse(url));
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view,
                    android.webkit.ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileChooserCallback != null) {
                    fileChooserCallback.onReceiveValue(null);
                }
                fileChooserCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false);
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception exception) {
                    fileChooserCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }
        });

        FrameLayout root = new FrameLayout(this);
        root.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        errorSurface = buildErrorSurface(root);
        setContentView(root);

        webView.loadUrl(APP_URL);
    }

    private boolean handleExternalUrl(Uri uri) {
        if (uri == null) return true;
        // Keep local app assets inside the trusted WebView.
        if ("appassets.androidplatform.net".equals(uri.getHost())) return false;

        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        try {
            if ("tel".equals(scheme)) {
                // Open the native dialer with the number prefilled. The user
                // confirms the call; CALL_PHONE runtime permission is not needed.
                startActivity(new Intent(Intent.ACTION_DIAL, uri));
                return true;
            }
            if ("sms".equals(scheme) || "smsto".equals(scheme) ||
                    "mms".equals(scheme) || "mmsto".equals(scheme)) {
                // sms:/smsto: are opaque Android URIs. Their query is part of the
                // encoded scheme-specific part, so getQueryParameter() is not safe
                // here; parse the encoded recipient/body before creating ACTION_SENDTO.
                String encodedPart = uri.getEncodedSchemeSpecificPart();
                if (encodedPart == null) encodedPart = "";
                int queryIndex = encodedPart.indexOf('?');
                String encodedRecipient = queryIndex >= 0
                    ? encodedPart.substring(0, queryIndex) : encodedPart;
                String recipient = Uri.decode(encodedRecipient).trim();
                if (recipient.isEmpty()) {
                    Toast.makeText(this, "شمارهٔ مخاطب برای پیامک معتبر نیست.",
                        Toast.LENGTH_LONG).show();
                    return true;
                }

                Uri messageUri = Uri.fromParts("smsto", recipient, null);
                Intent message = new Intent(Intent.ACTION_SENDTO, messageUri);
                String body = extractSmsBody(encodedPart);
                if (body != null && !body.isEmpty()) {
                    message.putExtra("sms_body", body);
                    message.putExtra(Intent.EXTRA_TEXT, body);
                }
                startActivity(message);
                return true;
            }
        } catch (android.content.ActivityNotFoundException exception) {
            Toast.makeText(this, "برنامهٔ تماس یا پیام‌رسان پیش‌فرض در دستگاه پیدا نشد.",
                Toast.LENGTH_LONG).show();
            return true;
        } catch (Exception exception) {
            Toast.makeText(this, "بازکردن برنامهٔ تماس یا پیام‌رسان ممکن نشد.",
                Toast.LENGTH_LONG).show();
            return true;
        }
        // Never navigate arbitrary external URLs or schemes inside the local app.
        return true;
    }

    /**
     * Extract the optional body from an sms:/smsto: opaque URI.
     * Example: smsto:%2B98912...?&body=Hello%20there
     */
    static String extractSmsBody(String encodedSchemeSpecificPart) {
        if (encodedSchemeSpecificPart == null) return null;
        int queryIndex = encodedSchemeSpecificPart.indexOf('?');
        if (queryIndex < 0 || queryIndex >= encodedSchemeSpecificPart.length() - 1) return null;

        String query = encodedSchemeSpecificPart.substring(queryIndex + 1);
        String[] parameters = query.split("&");
        for (String parameter : parameters) {
            if (parameter == null || parameter.isEmpty()) continue;
            int equalsIndex = parameter.indexOf('=');
            String encodedKey = equalsIndex >= 0 ? parameter.substring(0, equalsIndex) : parameter;
            if (!"body".equalsIgnoreCase(Uri.decode(encodedKey))) continue;
            String encodedValue = equalsIndex >= 0 ? parameter.substring(equalsIndex + 1) : "";
            return Uri.decode(encodedValue);
        }
        return null;
    }

    private View buildErrorSurface(FrameLayout root) {
        android.widget.LinearLayout surface = new android.widget.LinearLayout(this);
        surface.setOrientation(android.widget.LinearLayout.VERTICAL);
        surface.setGravity(android.view.Gravity.CENTER);
        int pad = dp(24);
        surface.setPadding(pad, pad, pad, pad);
        surface.setBackgroundColor(Color.rgb(10, 12, 17));
        surface.setVisibility(View.GONE);

        TextView title = new TextView(this);
        title.setText("برنامه نمی‌تواند بارگذاری شود");
        title.setTextColor(Color.WHITE);
        title.setTextSize(18f);
        title.setGravity(android.view.Gravity.CENTER);

        TextView body = new TextView(this);
        body.setText("برای ادامه، اتصال اینترنت لازم است. بعد از وصل‌شدن، دوباره تلاش کنید. " +
            "داده‌های محلی شما پاک نشده است.");
        body.setTextColor(Color.argb(180, 255, 255, 255));
        body.setTextSize(13f);
        body.setGravity(android.view.Gravity.CENTER);

        Button retry = new Button(this);
        retry.setText("تلاش دوباره");
        retry.setOnClickListener(v -> {
            surface.setVisibility(View.GONE);
            webView.loadUrl(APP_URL);
        });

        surface.addView(title);
        int bodyMarginTop = dp(12);
        body.setPadding(0, bodyMarginTop, 0, 0);
        surface.addView(body);
        int retryMarginTop = dp(18);
        surface.addView(retry);

        root.addView(surface, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        return surface;
    }

    private void showErrorSurface() {
        if (errorSurface != null) {
            errorSurface.setVisibility(View.VISIBLE);
        }
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && fileChooserCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                result = new Uri[] { data.getData() };
            }
            fileChooserCallback.onReceiveValue(result);
            fileChooserCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        // Detach the WebView before the Activity is destroyed: leaving it attached
        // while the process is torn down is a classic source of crashes and a
        // leaked native buffer. It also guarantees a clean native teardown.
        if (webView != null) {
            View parent = (View) webView.getParent();
            if (parent instanceof ViewGroup) {
                ((ViewGroup) parent).removeView(webView);
            }
            if (assetLoader != null) {
                // WebViewAssetLoader exposes no teardown method; dropping the
                // reference (with the Activity) is its full lifecycle.
                assetLoader = null;
            }
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
