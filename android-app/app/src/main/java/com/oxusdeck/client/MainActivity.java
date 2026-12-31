package com.oxusdeck.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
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

                    TextView keyView = new TextView(this);
                    keyView.setGravity(Gravity.CENTER);
                    keyView.setPadding(10, 10, 10, 10);

                    LinearLayout.LayoutParams cellParams = new LinearLayout.LayoutParams(
                            0,
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            1f
                    );
                    cellParams.setMargins(6, 6, 6, 6);
                    keyView.setLayoutParams(cellParams);

                    GradientDrawable bg = new GradientDrawable();
                    bg.setCornerRadius(12f);

                    if (btnData == null) {
                        bg.setColor(Color.parseColor("#14171C"));
                        bg.setStroke(2, Color.parseColor("#222630"));
                        applyDrawable(keyView, bg);
                    } else {
                        String label = btnData.optString("label", "Tus");
                        String sub = btnData.optString("sublabel", "");
                        String colorHex = btnData.optString("color", "#232832");
                        String actionType = btnData.optString("actionType", "");

                        boolean isActiveScene = "obs_scene".equals(actionType)
                                && currentObsScene.equals(btnData.optString("obsSceneName", ""));
                        boolean isMuted = "obs_audio_mute".equals(actionType)
                                && Boolean.TRUE.equals(mutedInputs.get(btnData.optString("obsAudioInput", "")));

                        int fillColor = isMuted
                                ? Color.parseColor("#B91C1C")
                                : parseColorSafe(colorHex, "#232832");
                        bg.setColor(fillColor);
                        bg.setStroke(isActiveScene ? 6 : 2,
                                isActiveScene ? Color.parseColor("#22C55E") : Color.parseColor("#353C4A"));
                        applyDrawable(keyView, bg);
                        keyView.setTextColor(Color.WHITE);
                        keyView.setTextSize(15);
                        keyView.setText(sub.length() == 0 ? label : (label + "\n" + sub));

                        keyView.setOnTouchListener(new View.OnTouchListener() {
                            @Override
                            public boolean onTouch(View v, MotionEvent event) {
                                int action = event.getAction();
                                if (action == MotionEvent.ACTION_DOWN) {
                                    v.setAlpha(0.75f);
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
                    rowLayout.addView(keyView);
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
