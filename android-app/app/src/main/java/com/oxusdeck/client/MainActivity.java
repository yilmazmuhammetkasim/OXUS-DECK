package com.oxusdeck.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;

/**
 * OXUS DECK Native Android Client (minSdk 19 / Android 4.4 KitKat -> Android 15+)
 * Uses pure LinearLayout weights (API 1+) to avoid API 21 GridLayout.spec crashes on Android 4.4.
 */
public class MainActivity extends Activity implements OxusConnection.Listener {

    private static final String PREFS = "oxus_deck_prefs";
    private LinearLayout deckContainer;
    private LinearLayout pageTabsContainer;
    private TextView tvStatus;
    private OxusConnection connection;
    private final Handler uiHandler = new Handler(Looper.getMainLooper());

    private JSONObject activeProfile;
    private int activePageIndex = 0;
    private String currentObsScene = "";
    private final Map<String, Boolean> mutedInputs = new HashMap<String, Boolean>();
    private final Map<String, Long> doubleTapGuard = new HashMap<String, Long>();
    private final Map<String, Bitmap> imageCache = new HashMap<String, Bitmap>();
    private volatile boolean isConnected = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            setContentView(R.layout.activity_main);
            enableImmersiveFullscreen();

            deckContainer = (LinearLayout) findViewById(R.id.deckContainer);
            pageTabsContainer = (LinearLayout) findViewById(R.id.pageTabsContainer);
            tvStatus = (TextView) findViewById(R.id.tvStatus);
            Button btnPair = (Button) findViewById(R.id.btnPair);

            btnPair.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    showPairDialog();
                }
            });

            renderWaitingScreen("USB Kablo ile: PC'de OXUS DECK -> Cihaz Baglantisi -> 'USB Cihazi Tara ve Bagla' butonuna basin.\n\nWi-Fi ile: Ayni agda otomatik bulunur veya 'IP / PIN Gir' butonundan baglanin.");

            connection = new OxusConnection(this);
            connection.startUsbServer(9847);
            connection.startUdpDiscovery(9846);

            SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
            String savedIp = sp.getString("ip", "");
            int savedPort = sp.getInt("port", 9845);
            String savedPin = sp.getString("pin", "482916");
            if (savedIp != null && savedIp.length() > 0 && !"127.0.0.1".equals(savedIp)) {
                tvStatus.setText("Baglaniyor: " + savedIp);
                connection.connect(savedIp, savedPort, savedPin);
            } else {
                tvStatus.setText("USB / PC Bekleniyor...");
            }
        } catch (Throwable t) {
            if (tvStatus != null) {
                tvStatus.setText("Hata: " + t.getMessage());
            }
        }
    }

    private void enableImmersiveFullscreen() {
        try {
            View decorView = getWindow().getDecorView();
            if (decorView == null) return;
            if (Build.VERSION.SDK_INT >= 19) {
                decorView.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                | View.SYSTEM_UI_FLAG_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                );
            } else {
                decorView.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LOW_PROFILE);
            }
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enableImmersiveFullscreen();
    }

    private int parseColorSafe(String hex, String fallback) {
        try {
            if (hex != null && hex.startsWith("#")) {
                return Color.parseColor(hex);
            }
        } catch (Throwable ignored) {
        }
        return Color.parseColor(fallback);
    }

    private void renderWaitingScreen(String message) {
        if (deckContainer == null) return;
        deckContainer.removeAllViews();

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
        );
        box.setLayoutParams(lp);
        box.setPadding(32, 32, 32, 32);

        TextView title = new TextView(this);
        title.setText("OXUS DECK Hazir");
        title.setTextColor(Color.parseColor("#ECEFF4"));
        title.setTextSize(20);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView body = new TextView(this);
        body.setText(message);
        body.setTextColor(Color.parseColor("#9AA4B2"));
        body.setTextSize(14);
        body.setGravity(Gravity.CENTER);
        body.setPadding(0, 14, 0, 22);
        box.addView(body);

        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.CENTER);

        Button usbBtn = new Button(this);
        usbBtn.setText("USB ile Baglan");
        usbBtn.setTextColor(Color.WHITE);
        usbBtn.setBackgroundColor(Color.parseColor("#F97316"));
        usbBtn.setPadding(24, 12, 24, 12);
        usbBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                connection.startUsbServer(9847);
                if (connection.isUsbConnected()) {
                    tvStatus.setText("USB Bagli");
                    return;
                }
                SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
                String pin = sp.getString("pin", "482916");
                tvStatus.setText("USB hazir — PC'de 'USB Cihazi Tara ve Bagla' basin");
                connection.connect("127.0.0.1", 9845, pin);
            }
        });
        LinearLayout.LayoutParams usbLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        usbLp.setMargins(0, 0, 14, 0);
        usbBtn.setLayoutParams(usbLp);
        btnRow.addView(usbBtn);

        Button pairNow = new Button(this);
        pairNow.setText("IP / PIN Gir");
        pairNow.setTextColor(Color.WHITE);
        pairNow.setBackgroundColor(Color.parseColor("#232832"));
        pairNow.setPadding(24, 12, 24, 12);
        pairNow.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showPairDialog();
            }
        });
        btnRow.addView(pairNow);

        box.addView(btnRow);

        deckContainer.addView(box);
    }

    @Override
    public void onConnected() {
        isConnected = true;
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                tvStatus.setText(connection.isUsbConnected() ? "PC Bagli (USB)" : "PC Bagli");
                tvStatus.setTextColor(Color.parseColor("#22C55E"));
                if (!connection.isUsbConnected()) {
                    connection.sendText("{\"type\":\"hello\",\"device\":\"OXUS Android\"}");
                }
            }
        });
    }

    @Override
    public void onDisconnected(final String reason) {
        if (connection != null && connection.isUsbConnected()) return;
        isConnected = false;
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                if (connection != null && connection.isUsbConnected()) return;
                tvStatus.setText("USB / PC Bekleniyor...");
                tvStatus.setTextColor(Color.parseColor("#F97316"));
            }
        });
    }

    @Override
    public void onPcDiscovered(final String ip, final int port, final String hostname) {
        if (isConnected) return;
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                if (isConnected) return;
                tvStatus.setText("Bulundu: " + hostname + " (" + ip + ")");
                SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
                String pin = sp.getString("pin", "482916");
                sp.edit().putString("ip", ip).putInt("port", port).apply();
                connection.connect(ip, port, pin);
            }
        });
    }

    @Override
    public void onMessage(final String jsonText) {
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject msg = new JSONObject(jsonText);
                    String type = msg.optString("type");
                    if ("sync_profile".equals(type)) {
                        activeProfile = msg.getJSONObject("profile");
                        imageCache.clear();
                        activePageIndex = 0;
                        renderPageTabs();
                        renderGrid();
                    } else if ("obs_state".equals(type)) {
                        currentObsScene = msg.optString("currentScene", currentObsScene);
                        JSONObject mutes = msg.optJSONObject("mutedInputs");
                        if (mutes != null) {
                            mutedInputs.clear();
                            JSONArray names = mutes.names();
                            if (names != null) {
                                for (int i = 0; i < names.length(); i++) {
                                    String key = names.getString(i);
                                    mutedInputs.put(key, mutes.optBoolean(key, false));
                                }
                            }
                        }
                        renderGrid();
                    }
                } catch (Throwable ignored) {
                }
            }
        });
    }

    private void renderPageTabs() {
        pageTabsContainer.removeAllViews();
        if (activeProfile == null) return;
        JSONArray pages = activeProfile.optJSONArray("pages");
        if (pages == null) return;

        for (int i = 0; i < pages.length(); i++) {
            final int idx = i;
            JSONObject page = pages.optJSONObject(i);
            Button tab = new Button(this);
            tab.setText(page != null ? page.optString("name", "Sayfa") : "Sayfa");
            tab.setTextSize(12);
            tab.setAllCaps(false);
            tab.setTextColor(idx == activePageIndex ? Color.WHITE : Color.parseColor("#9AA4B2"));
            tab.setBackgroundColor(idx == activePageIndex ? Color.parseColor("#F97316") : Color.parseColor("#1B1F26"));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.MATCH_PARENT
            );
            lp.setMargins(0, 0, 8, 0);
            tab.setLayoutParams(lp);
            tab.setPadding(16, 0, 16, 0);
            tab.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    activePageIndex = idx;
                    renderPageTabs();
                    renderGrid();
                }
            });
            pageTabsContainer.addView(tab);
        }
    }

    @SuppressWarnings("deprecation")
    private void applyDrawable(View v, GradientDrawable bg) {
        if (Build.VERSION.SDK_INT >= 16) {
            v.setBackground(bg);
        } else {
            v.setBackgroundDrawable(bg);
        }
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
        );
    }

    private Bitmap getCachedKeyBitmap(String cacheKey, String dataUrl) {
        if (dataUrl == null || dataUrl.length() == 0) return null;
        Bitmap cached = imageCache.get(cacheKey);
        if (cached != null && !cached.isRecycled()) return cached;
        try {
            String base64Part = dataUrl;
            int commaIdx = dataUrl.indexOf(',');
            if (commaIdx >= 0) {
                base64Part = dataUrl.substring(commaIdx + 1);
            }
            byte[] bytes = Base64.decode(base64Part, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bmp == null) return null;
            imageCache.put(cacheKey, bmp);
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private void renderGrid() {
        try {
            deckContainer.removeAllViews();
            if (activeProfile == null) return;
            JSONArray pages = activeProfile.optJSONArray("pages");
            if (pages == null || activePageIndex >= pages.length()) return;

            String preset = activeProfile.optString("gridPreset", "t27d_5x3");
            int cols = "compact_4x3".equals(preset) ? 4 : ("wide_6x3".equals(preset) ? 6 : 5);
            int rows = 3;

            JSONObject page = pages.optJSONObject(activePageIndex);
            JSONArray buttons = page != null ? page.optJSONArray("buttons") : null;
            Map<Integer, JSONObject> slotMap = new HashMap<Integer, JSONObject>();
            if (buttons != null) {
                for (int i = 0; i < buttons.length(); i++) {
                    JSONObject btn = buttons.optJSONObject(i);
                    if (btn != null) slotMap.put(btn.optInt("slotIndex", -1), btn);
                }
            }

            int marginPx = dp(5);
            int padPx = dp(8);
            int iconSizePx = dp(cols >= 6 ? 26 : 30);
            int cornerPx = dp(12);

            for (int r = 0; r < rows; r++) {
                LinearLayout rowLayout = new LinearLayout(this);
                rowLayout.setOrientation(LinearLayout.HORIZONTAL);
                LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        0,
                        1f
                );
                rowLayout.setLayoutParams(rowParams);

                for (int c = 0; c < cols; c++) {
                    int s = r * cols + c;
                    final JSONObject btnData = slotMap.get(s);

                    FrameLayout keyFrame = new FrameLayout(this);
                    LinearLayout.LayoutParams cellParams = new LinearLayout.LayoutParams(
                            0,
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            1f
                    );
                    cellParams.setMargins(marginPx, marginPx, marginPx, marginPx);
                    keyFrame.setLayoutParams(cellParams);

                    if (btnData == null) {
                        GradientDrawable emptyBg = new GradientDrawable();
                        emptyBg.setCornerRadius(cornerPx);
                        emptyBg.setColor(Color.parseColor("#14171C"));
                        emptyBg.setStroke(2, Color.parseColor("#222630"));
                        applyDrawable(keyFrame, emptyBg);
                    } else {
                        String btnId = btnData.optString("id", "slot_" + s);
                        String label = btnData.optString("label", "Tus");
                        String sub = btnData.optString("sublabel", "");
                        String iconKey = btnData.optString("icon", "monitor");
                        String colorHex = btnData.optString("color", "#232832");
                        String actionType = btnData.optString("actionType", "");
                        String bgImageStr = btnData.optString("backgroundImage", "");
                        boolean hideIcon = btnData.optBoolean("hideIcon", false);
                        boolean hideLabel = btnData.optBoolean("hideLabel", false);

                        boolean isActiveScene = "obs_scene".equals(actionType)
                                && currentObsScene.equals(btnData.optString("obsSceneName", ""));
                        boolean isMuted = "obs_audio_mute".equals(actionType)
                                && Boolean.TRUE.equals(mutedInputs.get(btnData.optString("obsAudioInput", "")));

                        if (isMuted) {
                            if ("mic".equals(iconKey)) {
                                iconKey = "mic_off";
                            } else if ("volume".equals(iconKey) || "volume_up".equals(iconKey) || "volume_down".equals(iconKey)) {
                                iconKey = "volume_x";
                            }
                        }

                        Bitmap bgBitmap = bgImageStr.length() > 0
                                ? getCachedKeyBitmap(btnId + "_" + bgImageStr.hashCode(), bgImageStr)
                                : null;

                        if (bgBitmap != null) {
                            OxusKeyImageView bgView = new OxusKeyImageView(this);
                            bgView.setImage(bgBitmap, cornerPx);
                            keyFrame.addView(bgView, new FrameLayout.LayoutParams(
                                    FrameLayout.LayoutParams.MATCH_PARENT,
                                    FrameLayout.LayoutParams.MATCH_PARENT
                            ));

                            View scrimView = new View(this);
                            GradientDrawable scrimBg = new GradientDrawable();
                            scrimBg.setCornerRadius(cornerPx);
                            if (isMuted) {
                                scrimBg.setColor(Color.parseColor("#99B91C1C"));
                            } else if (hideIcon && hideLabel) {
                                scrimBg.setColor(Color.parseColor("#20000000"));
                            } else {
                                scrimBg.setColor(Color.parseColor("#73000000"));
                            }
                            scrimBg.setStroke(isActiveScene ? dp(3) : 2,
                                    isActiveScene ? Color.parseColor("#22C55E") : Color.parseColor("#454E5E"));
                            applyDrawable(scrimView, scrimBg);
                            keyFrame.addView(scrimView, new FrameLayout.LayoutParams(
                                    FrameLayout.LayoutParams.MATCH_PARENT,
                                    FrameLayout.LayoutParams.MATCH_PARENT
                            ));
                        } else {
                            GradientDrawable solidBg = new GradientDrawable();
                            solidBg.setCornerRadius(cornerPx);
                            int fillColor = isMuted
                                    ? Color.parseColor("#B91C1C")
                                    : parseColorSafe(colorHex, "#232832");
                            solidBg.setColor(fillColor);
                            solidBg.setStroke(isActiveScene ? dp(3) : 2,
                                    isActiveScene ? Color.parseColor("#22C55E") : Color.parseColor("#353C4A"));
                            applyDrawable(keyFrame, solidBg);
                        }

                        LinearLayout keyContent = new LinearLayout(this);
                        keyContent.setOrientation(LinearLayout.VERTICAL);
                        keyContent.setGravity(Gravity.CENTER);
                        keyContent.setPadding(padPx, padPx, padPx, padPx);
                        keyFrame.addView(keyContent, new FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.MATCH_PARENT,
                                FrameLayout.LayoutParams.MATCH_PARENT
                        ));

                        if (!hideIcon) {
                            OxusIconView iconView = new OxusIconView(this);
                            iconView.setIcon(iconKey, Color.WHITE);
                            LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(iconSizePx, iconSizePx);
                            iconLp.setMargins(0, 0, 0, hideLabel ? 0 : dp(6));
                            iconView.setLayoutParams(iconLp);
                            keyContent.addView(iconView);
                        }

                        if (!hideLabel) {
                            TextView tvLabel = new TextView(this);
                            tvLabel.setText(label);
                            tvLabel.setTextColor(Color.WHITE);
                            tvLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, cols >= 6 ? 12 : 13);
                            tvLabel.setTypeface(Typeface.DEFAULT_BOLD);
                            tvLabel.setGravity(Gravity.CENTER);
                            tvLabel.setSingleLine(true);
                            tvLabel.setEllipsize(TextUtils.TruncateAt.END);
                            keyContent.addView(tvLabel);

                            if (sub.length() > 0) {
                                TextView tvSub = new TextView(this);
                                tvSub.setText(sub);
                                tvSub.setTextColor(Color.parseColor("#E5E9F0"));
                                tvSub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
                                tvSub.setGravity(Gravity.CENTER);
                                tvSub.setSingleLine(true);
                                tvSub.setEllipsize(TextUtils.TruncateAt.END);
                                tvSub.setPadding(0, dp(2), 0, 0);
                                keyContent.addView(tvSub);
                            }
                        }

                        keyFrame.setOnTouchListener(new View.OnTouchListener() {
                            @Override
                            public boolean onTouch(View v, MotionEvent event) {
                                int action = event.getAction();
                                if (action == MotionEvent.ACTION_DOWN) {
                                    v.setAlpha(0.72f);
                                    triggerButton(btnData);
                                    return true;
                                } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                                    v.setAlpha(1.0f);
                                    return true;
                                }
                                return false;
                            }
                        });
                    }
                    rowLayout.addView(keyFrame);
                }
                deckContainer.addView(rowLayout);
            }
        } catch (Throwable t) {
            tvStatus.setText("Izgara hatasi: " + t.getMessage());
        }
    }

    private void triggerButton(JSONObject btn) {
        String id = btn.optString("id");
        boolean requireDouble = btn.optBoolean("requireDoubleTap", false);
        if (requireDouble) {
            long now = System.currentTimeMillis();
            Long lastTap = doubleTapGuard.get(id);
            if (lastTap == null || (now - lastTap) > 2500) {
                doubleTapGuard.put(id, now);
                tvStatus.setText("Onay icin tekrar dokun: " + btn.optString("label"));
                return;
            }
            doubleTapGuard.remove(id);
        }

        if ("page_switch".equals(btn.optString("actionType"))) {
            String targetId = btn.optString("targetPageId");
            JSONArray pages = activeProfile.optJSONArray("pages");
            if (pages != null) {
                for (int i = 0; i < pages.length(); i++) {
                    if (targetId.equals(pages.optJSONObject(i).optString("id"))) {
                        activePageIndex = i;
                        renderPageTabs();
                        renderGrid();
                        return;
                    }
                }
            }
        }

        try {
            JSONObject cmd = new JSONObject();
            cmd.put("type", "trigger");
            cmd.put("button", btn);
            connection.sendText(cmd.toString());
        } catch (Throwable ignored) {
        }
    }

    private void showPairDialog() {
        final SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(30, 20, 30, 10);

        final EditText etIp = new EditText(this);
        etIp.setHint("Bilgisayar IP (ornek: 192.168.1.35 veya 127.0.0.1)");
        etIp.setText(sp.getString("ip", ""));
        layout.addView(etIp);

        final EditText etPin = new EditText(this);
        etPin.setHint("6 Haneli PIN (varsayilan: 482916)");
        etPin.setText(sp.getString("pin", "482916"));
        layout.addView(etPin);

        new AlertDialog.Builder(this)
                .setTitle("OXUS DECK PC Baglantisi")
                .setView(layout)
                .setPositiveButton("Baglan", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String ip = etIp.getText().toString().trim();
                        String pin = etPin.getText().toString().trim();
                        sp.edit().putString("ip", ip).putString("pin", pin).apply();
                        if (ip.length() > 0) {
                            tvStatus.setText("Baglaniyor: " + ip);
                            connection.connect(ip, 9845, pin);
                        }
                    }
                })
                .setNegativeButton("Iptal", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (connection != null) {
            connection.stopUdpDiscovery();
            connection.stopUsbServer();
            connection.disconnect();
        }
    }
}
