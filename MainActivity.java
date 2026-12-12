package com.apdla.tayar;

import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.WindowManager;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String PREF = "tayar_prefs";
    private static final String ASKED = "fsi_asked";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        super.onCreate(savedInstanceState);
        TayarFcmService.ensureChannel(this);
        checkFullScreen(true);
        openOverKeyguard();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openOverKeyguard();
    }

    @Override
    public void onResume() {
        super.onResume();
        checkFullScreen(false);
    }

    private void openOverKeyguard() {
        try {
            Intent it = getIntent();
            if (it == null || it.getData() == null) return;
            if (String.valueOf(it.getData()).indexOf("order=") < 0) return;
            KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (km != null && km.isKeyguardLocked()) {
                if (Build.VERSION.SDK_INT >= 26) {
                    km.requestDismissKeyguard(this, null);
                } else {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private boolean canFullScreen() {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = getSystemService(NotificationManager.class);
        return nm == null || nm.canUseFullScreenIntent();
    }

    private void checkFullScreen(boolean allowAsk) {
        boolean ok = canFullScreen();
        if (!ok && allowAsk) {
            SharedPreferences sp = getSharedPreferences(PREF, MODE_PRIVATE);
            if (!sp.getBoolean(ASKED, false)) {
                sp.edit().putBoolean(ASKED, true).apply();
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                }
            }
        }
        final String js = "window.TAYAR_FSI=" + (ok ? "true" : "false") + ";";
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().postDelayed(new Runnable() {
                    public void run() {
                        try {
                            getBridge().getWebView().evaluateJavascript(js, null);
                        } catch (Exception ignored) {
                        }
                    }
                }, 1200);
            }
        } catch (Exception ignored) {
        }
    }
}
