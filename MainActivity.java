package com.apdla.tayar;

import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String PREF = "tayar_prefs";
    private static final String ASKED = "fsi_asked";

    /* التطبيق قدام المستخدم ولا لأ — خدمة الإشعارات بتقراها */
    public static volatile boolean visible = false;

    private String pendingOrder = null;

    /* الجسر بين الصفحة وأندرويد: ملء الشاشة + رقم الأوردر اللي جاي من الإشعار */
    public class TayarBridge {
        @JavascriptInterface
        public void fullscreen(final int on) {
            runOnUiThread(new Runnable() {
                public void run() {
                    applyFullscreen(on == 1);
                }
            });
        }

        @JavascriptInterface
        public String order() {
            return pendingOrder == null ? "" : pendingOrder;
        }

        @JavascriptInterface
        public void clearOrder() {
            pendingOrder = null;
        }

        /* صلاحية «الظهور فوق التطبيقات»: بنقراها وبنفتح شاشتها من الإعدادات */
        @JavascriptInterface
        public void setSignedIn(final int on) {
            try {
                getSharedPreferences(PREF, MODE_PRIVATE).edit().putBoolean("signed_in", on == 1).apply();
            } catch (Exception ignored) {
            }
            if (on == 0) {
                try {
                    NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                    if (nm != null) nm.cancelAll();
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public boolean signedIn() {
            try {
                return getSharedPreferences(PREF, MODE_PRIVATE).getBoolean("signed_in", true);
            } catch (Exception e) {
                return true;
            }
        }

        @JavascriptInterface
        public void share(final String txt) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("text/plain");
                        i.putExtra(Intent.EXTRA_TEXT, txt == null ? "" : txt);
                        startActivity(Intent.createChooser(i, "مشاركة التطبيق"));
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean overlay() {
            try {
                if (Build.VERSION.SDK_INT < 23) return true;
                return Settings.canDrawOverlays(MainActivity.this);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void overlaySettings() {
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
                } catch (Exception ignored) {
                }
            }
        }

        /* إذن «الإشعارات بملء الشاشة» (أندرويد ١٤+): الحالة + شاشتها */
        @JavascriptInterface
        public boolean fsi() {
            return canFullScreen();
        }

        @JavascriptInterface
        public void fsiSettings() {
            try {
                if (Build.VERSION.SDK_INT >= 34) {
                    startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                            Uri.parse("package:" + getPackageName())));
                } else {
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    startActivity(i);
                }
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        showOverLock();
        super.onCreate(savedInstanceState);
        TayarFcmService.ensureChannel(this);
        pendingOrder = orderFrom(getIntent());
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().addJavascriptInterface(new TayarBridge(), "TayarNative");
            }
        } catch (Exception ignored) {
        }
        checkFullScreen(true);
        pushOrder();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        showOverLock();
        String o = orderFrom(intent);
        if (o != null && o.length() > 0) pendingOrder = o;
        pushOrder();
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        checkFullScreen(false);
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    /* الشاشة تظهر فوق شاشة القفل وتصحّي الشاشة لو كانت مقفولة */
    private void showOverLock() {
        try {
            if (Build.VERSION.SDK_INT >= 27) {
                setShowWhenLocked(true);
                setTurnScreenOn(true);
            } else {
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                        | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
            }
        } catch (Exception ignored) {
        }
    }

    /* شاشة عرض الأوردر بتملى الشاشة كلها: شريط الحالة وشريط التنقل بيختفوا وهي مفتوحة */
    private void applyFullscreen(boolean on) {
        try {
            View dv = getWindow().getDecorView();
            if (on) {
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                dv.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            } else {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                dv.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            }
        } catch (Exception ignored) {
        }
    }

    /* رقم الأوردر من الإشعار: https://tayarbanha.pages.dev/?order=123 */
    private String orderFrom(Intent it) {
        try {
            if (it == null) return null;
            Uri u = it.getData();
            if (u == null) return null;
            String s = String.valueOf(u);
            int i = s.indexOf("order=");
            if (i < 0) return null;
            String v = s.substring(i + 6);
            int j = v.indexOf('&');
            if (j >= 0) v = v.substring(0, j);
            return v.replace("'", "").replace("\"", "").trim();
        } catch (Exception e) {
            return null;
        }
    }

    /* بنبعت رقم الأوردر للصفحة كذا مرة لحد ما الصفحة تكون جاهزة */
    private void pushOrder() {
        final String o = pendingOrder;
        if (o == null || o.length() == 0) return;
        try {
            if (!getSharedPreferences(PREF, MODE_PRIVATE).getBoolean("signed_in", true)) {
                pendingOrder = null;
                return;
            }
        } catch (Exception ignored) {
        }
        final String js = "window.TAYAR_ORDER='" + o + "';(function(){try{if(window.ofvFromPush)window.ofvFromPush(window.TAYAR_ORDER)}catch(e){}})();";
        int[] delays = new int[]{600, 1500, 3000, 6000, 10000, 16000};
        for (int k = 0; k < delays.length; k++) {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().postDelayed(new Runnable() {
                        public void run() {
                            try {
                                getBridge().getWebView().evaluateJavascript(js, null);
                            } catch (Exception ignored) {
                            }
                        }
                    }, delays[k]);
                }
            } catch (Exception ignored) {
            }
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
