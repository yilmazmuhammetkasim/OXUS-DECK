package com.oxusdeck.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;

/**
 * OXUS DECK Native Android Client (minSdk 19 / Android 4.4+ -> Android 15+)
 */
public class MainActivity extends Activity implements OxusConnection.Listener {

    private static final String PREFS = "oxus_deck_prefs";
    private GridLayout deckGrid;
    private LinearLayout pageTabsContainer;
    private TextView tvStatus;
    private OxusConnection connection;
    private final Handler uiHandler = new Handler(Looper.getMainLooper());

    private JSONObject activeProfile;
    private int activePageIndex = 0;
    private String currentObsScene = "";
    private final Map<String, Boolean> mutedInputs = new HashMap<>();
    private final Map<String, Long> doubleTapGuard = new HashMap<>();
    private boolean autoConnectedOnce = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        enableImmersiveFullscreen();
        setContentView(R.layout.activity_main);

        deckGrid = (GridLayout) findViewById(R.id.deckGrid);
        pageTabsContainer = (LinearLayout) findViewById(R.id.pageTabsContainer);
        tvStatus = (TextView) findViewById(R.id.tvStatus);
        Button btnPair = (Button) findViewById(R.id.btnPair);

        btnPair.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showPairDialog();
            }
        });

        connection = new OxusConnection(this);
        connection.startUdpDiscovery(9846);

        SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        String savedIp = sp.getString("ip", "");
        int savedPort = sp.getInt("port", 9845);
        String savedPin = sp.getString("pin", "482916");
        if (!savedIp.isEmpty()) {
            tvStatus.setText("Baglaniyor: " + savedIp);
            connection.connect(savedIp, savedPort, savedPin);
        } else {
            tvStatus.setText("Agda OXUS DECK PC araniyor...");
        }
    }

    private void enableImmersiveFullscreen() {
        View decorView = getWindow().getDecorView();
        decorView.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enableImmersiveFullscreen();
    }

    @Override
    public void onConnected() {
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                tvStatus.setText("PC Bagli");
                tvStatus.setTextColor(Color.parseColor("#22C55E"));
                connection.sendText("{\"type\":\"hello\",\"device\":\"OXUS Android\"}");
            }
        });
    }

    @Override
    public void onDisconnected(final String reason) {
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
                tvStatus.setText("Bagli degil: " + reason);
                tvStatus.setTextColor(Color.parseColor("#F97316"));
            }
        });
    }

    @Override
    public void onPcDiscovered(final String ip, final int port, final String hostname) {
        if (autoConnectedOnce) return;
        autoConnectedOnce = true;
        uiHandler.post(new Runnable() {
            @Override
            public void run() {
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
                } catch (Exception ignored) {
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

    private void renderGrid() {
        deckGrid.removeAllViews();
        if (activeProfile == null) return;
        JSONArray pages = activeProfile.optJSONArray("pages");
        if (pages == null || activePageIndex >= pages.length()) return;

        String preset = activeProfile.optString("gridPreset", "t27d_5x3");
        int cols = "compact_4x3".equals(preset) ? 4 : ("wide_6x3".equals(preset) ? 6 : 5);
        int rows = 3;
        deckGrid.setColumnCount(cols);
        deckGrid.setRowCount(rows);

        JSONObject page = pages.optJSONObject(activePageIndex);
        JSONArray buttons = page != null ? page.optJSONArray("buttons") : null;
        Map<Integer, JSONObject> slotMap = new HashMap<>();
        if (buttons != null) {
            for (int i = 0; i < buttons.length(); i++) {
                JSONObject btn = buttons.optJSONObject(i);
                if (btn != null) slotMap.put(btn.optInt("slotIndex", -1), btn);
            }
        }

        int totalSlots = cols * rows;
        for (int s = 0; s < totalSlots; s++) {
            final JSONObject btnData = slotMap.get(s);
            TextView keyView = new TextView(this);
            keyView.setGravity(Gravity.CENTER);
            keyView.setPadding(10, 10, 10, 10);

            GridLayout.LayoutParams lp = new GridLayout.LayoutParams(
                    GridLayout.spec(s / cols, 1f),
                    GridLayout.spec(s % cols, 1f)
            );
            lp.width = 0;
            lp.height = 0;
            lp.setMargins(6, 6, 6, 6);
            keyView.setLayoutParams(lp);

            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f);

            if (btnData == null) {
                bg.setColor(Color.parseColor("#14171C"));
                bg.setStroke(2, Color.parseColor("#222630"));
                keyView.setBackground(bg);
            } else {
                String label = btnData.optString("label", "Tus");
                String sub = btnData.optString("sublabel", "");
                String colorHex = btnData.optString("color", "#232832");
                String actionType = btnData.optString("actionType", "");

                boolean isActiveScene = "obs_scene".equals(actionType)
                        && currentObsScene.equals(btnData.optString("obsSceneName", ""));
                boolean isMuted = "obs_audio_mute".equals(actionType)
                        && Boolean.TRUE.equals(mutedInputs.get(btnData.optString("obsAudioInput", "")));

                int fillColor = isMuted ? Color.parseColor("#B91C1C") : Color.parseColor(colorHex);
                bg.setColor(fillColor);
                bg.setStroke(isActiveScene ? 6 : 2,
                        isActiveScene ? Color.parseColor("#22C55E") : Color.parseColor("#353C4A"));
                keyView.setBackground(bg);
                keyView.setTextColor(Color.WHITE);
                keyView.setTextSize(15);
                keyView.setText(sub.isEmpty() ? label : (label + "\n" + sub));

                keyView.setOnTouchListener(new View.OnTouchListener() {
                    @Override
                    public boolean onTouch(View v, MotionEvent event) {
                        if (event.getAction() == MotionEvent.ACTION_DOWN) {
                            v.setAlpha(0.75f);
                            triggerButton(btnData);
                            return true;
                        } else if (event.getAction() == MotionEvent.ACTION_UP || event.getAction() == MotionEvent.ACTION_CANCEL) {
                            v.setAlpha(1.0f);
                            return true;
                        }
                        return false;
                    }
                });
            }
            deckGrid.addView(keyView);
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
        } catch (Exception ignored) {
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
                        connection.connect(ip, 9845, pin);
                    }
                })
                .setNegativeButton("Iptal", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        connection.stopUdpDiscovery();
        connection.disconnect();
    }
}
