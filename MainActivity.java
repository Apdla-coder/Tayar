package com.apdla.tayar;

import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.print.pdf.PrintedPdfDocument;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

import com.getcapacitor.BridgeActivity;

import java.io.FileOutputStream;
import java.io.OutputStream;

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
            try {
                if (pendingOrder != null && pendingOrder.length() > 0) return pendingOrder;
                return getSharedPreferences(PREF, MODE_PRIVATE).getString("pending_order", "");
            } catch (Exception e) {
                return pendingOrder == null ? "" : pendingOrder;
            }
        }

        @JavascriptInterface
        public void clearOrder() {
            pendingOrder = null;
            try {
                getSharedPreferences(PREF, MODE_PRIVATE).edit().remove("pending_order").apply();
            } catch (Exception ignored) {
            }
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

        /* هل نغمة طيّار موجودة في الـAPK؟ (الصفحة بتعمل قناة إشعارات بصوتها بس لو موجودة) */
        @JavascriptInterface
        public boolean brandSound() {
            try {
                return getResources().getIdentifier("tayar_chime", "raw", getPackageName()) != 0;
            } catch (Exception e) {
                return false;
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

        /* الخدمة الخفيفة: بتشتغل لما الشفت يفتح وبتقف لما يقفل */
        @JavascriptInterface
        public void keepAlive(final int on) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        if (on == 1) TayarKeepAliveService.start(MainActivity.this);
                        else TayarKeepAliveService.stop(MainActivity.this);
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean keepAliveOn() {
            return TayarKeepAliveService.running;
        }

        /* توكن الإشعارات اللي الـAPK حفظه بنفسه لو الفايربيز جدّده والتطبيق مقفول */
        @JavascriptInterface
        public String pushToken() {
            try {
                return getSharedPreferences(PREF, MODE_PRIVATE).getString("fcm_token", "");
            } catch (Exception e) {
                return "";
            }
        }

        /* استثناء البطارية: من غيره أندرويد بيقفل الخدمة على شاومي وسامسونج */
        @JavascriptInterface
        public boolean batteryExempt() {
            try {
                if (Build.VERSION.SDK_INT < 23) return true;
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(android.content.Context.POWER_SERVICE);
                return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            } catch (Exception e) {
                return true;
            }
        }

        @JavascriptInterface
        public void batterySettings() {
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName())));
                    return;
                }
            } catch (Exception ignored) {
            }
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception ignored) {
            }
        }

        /* إذن «الإشعارات بملء الشاشة» (أندرويد ١٤+): الحالة + شاشتها */
        @JavascriptInterface
        public boolean fsi() {
            return canFullScreen();
        }

        @JavascriptInterface
        public void saveImage(final String b64, final String cbId) {
            new Thread(new Runnable() {
                public void run() {
                    Bitmap bm = bmpFrom(b64);
                    if (bm == null) { postCb(cbId, "err:decode"); return; }
                    Uri u = saveToPictures(bm, "tayar-card-" + System.currentTimeMillis() + ".png");
                    postCb(cbId, u == null ? "err:save" : "ok");
                }
            }).start();
        }

        @JavascriptInterface
        public void shareImage(final String b64, final String cbId) {
            final Bitmap bm = bmpFrom(b64);
            if (bm == null) { postCb(cbId, "err:decode"); return; }
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Uri u = saveToPictures(bm, "tayar-share-" + System.currentTimeMillis() + ".png");
                        if (u == null) { postCb(cbId, "err:save"); return; }
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("image/png");
                        i.putExtra(Intent.EXTRA_STREAM, u);
                        i.putExtra(Intent.EXTRA_TEXT, "كارنيه كابتن طيّار");
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(i, "مشاركة الكارنيه"));
                        postCb(cbId, "ok");
                    } catch (Exception e) {
                        postCb(cbId, "err:share");
                    }
                }
            });
        }

        @JavascriptInterface
        public void printImage(final String b64, final String cbId) {
            final Bitmap bm = bmpFrom(b64);
            if (bm == null) { postCb(cbId, "err:decode"); return; }
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        printBitmap(bm, cbId);
                    } catch (Exception e) {
                        postCb(cbId, "err:print");
                    }
                }
            });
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
            if (pendingOrder == null || pendingOrder.length() == 0) {
                pendingOrder = getSharedPreferences(PREF, MODE_PRIVATE).getString("pending_order", null);
            } else {
                getSharedPreferences(PREF, MODE_PRIVATE).edit().putString("pending_order", pendingOrder).apply();
            }
        } catch (Exception ignored) {
        }
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                /* الصوت: نسمح بالتشغيل من غير لمسة، عشان رنة الأوردر تطلع والشاشة لسه مفتوحة */
                try {
                    getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
                } catch (Exception ignored) {
                }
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
        if (o != null && o.length() > 0) {
            pendingOrder = o;
            try {
                getSharedPreferences(PREF, MODE_PRIVATE).edit().putString("pending_order", o).apply();
            } catch (Exception ignored) {
            }
        }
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
            try {
                String ex = it.getStringExtra("order_id");
                if (ex == null) ex = it.getStringExtra("order");
                if (ex != null && ex.length() > 0) return ex.replace("'", "").replace("\"", "").trim();
            } catch (Exception ignored) {
            }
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
        final String js = "(function(){var id='" + o + "';"
                + "if(window.__TAYAR_WANT===id)return;window.__TAYAR_WANT=id;"
                + "var n=0;var t=setInterval(function(){"
                + "n++;try{"
                + "window.TAYAR_ORDER=id;"
                + "try{if(!/[?&]order=/.test(location.search))history.replaceState(null,'',location.pathname+location.search+(location.search?'&':'?')+'order='+id)}catch(e){}"
                + "if(window.OFV&&OFV.open&&String(OFV.rid)===id){clearInterval(t);return}"
                + "if(window.ofvFromPush&&n%4===1)window.ofvFromPush(id);"
                + "}catch(e){}"
                + "if(n>120)clearInterval(t);"
                + "},500);})();";
        int[] delays = new int[]{300, 1500, 4000, 9000};
        for (int k = 0; k < delays.length; k++) postJs(js, delays[k], 0);
    }

    /* بنرمي السكربت على الـdecorView (موجود دايمًا) وبندوّر على الـWebView وقت التنفيذ،
       فلو الـWebView لسه مش جاهز بنعيد المحاولة بدل ما الحقن كله يضيع */
    private void postJs(final String js, final long delay, final int attempt) {
        try {
            Runnable r = new Runnable() {
                public void run() {
                    try {
                        if (getBridge() != null && getBridge().getWebView() != null) {
                            getBridge().getWebView().evaluateJavascript(js, null);
                            return;
                        }
                    } catch (Exception ignored) {
                    }
                    if (attempt < 30) postJs(js, 600, attempt + 1);
                }
            };
            android.view.View dv = (getWindow() != null) ? getWindow().getDecorView() : null;
            if (dv != null) dv.postDelayed(r, delay);
            else new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(r, delay);
        } catch (Exception ignored) {
        }
    }

    private void postCb(final String id, final String res) {
        if (id == null || id.length() == 0) return;
        runOnUiThread(new Runnable() {
            public void run() {
                try {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(
                                "window.TayarNativeCB&&window.TayarNativeCB('" + id + "','" + res + "')", null);
                    }
                } catch (Exception ignored) {
                }
            }
        });
    }

    private Bitmap bmpFrom(String b64) {
        try {
            String s = b64 == null ? "" : b64;
            int k = s.indexOf("base64,");
            if (k >= 0) s = s.substring(k + 7);
            byte[] raw = Base64.decode(s, Base64.DEFAULT);
            if (raw == null || raw.length == 0) return null;
            Bitmap bm = BitmapFactory.decodeByteArray(raw, 0, raw.length);
            if (bm == null || bm.getWidth() <= 0 || bm.getHeight() <= 0) return null;
            return bm;
        } catch (Exception e) {
            return null;
        }
    }

    private Uri saveToPictures(Bitmap bm, String name) {
        if (bm == null) return null;
        if (Build.VERSION.SDK_INT < 29) return null;
        OutputStream os = null;
        try {
            ContentResolver cr = getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Tayar");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return null;
            os = cr.openOutputStream(uri);
            if (os == null) return null;
            bm.compress(Bitmap.CompressFormat.PNG, 100, os);
            os.flush();
            os.close();
            os = null;
            ContentValues done = new ContentValues();
            done.put(MediaStore.Images.Media.IS_PENDING, 0);
            cr.update(uri, done, null, null);
            return uri;
        } catch (Exception e) {
            try {
                if (os != null) os.close();
            } catch (Exception ignored) {
            }
            return null;
        }
    }

    private void printBitmap(final Bitmap bm, final String cbId) {
        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
        if (pm == null) {
            postCb(cbId, "err:print");
            return;
        }
        final PrintAttributes attrs = new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .build();
        pm.print("tayar-card", new PrintDocumentAdapter() {
            public void onLayout(PrintAttributes oldA, PrintAttributes newA, CancellationSignal sig,
                                 LayoutResultCallback cbx, Bundle extras) {
                if (sig != null && sig.isCanceled()) {
                    cbx.onLayoutCancelled();
                    return;
                }
                PrintDocumentInfo info = new PrintDocumentInfo.Builder("tayar-card.pdf")
                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .build();
                cbx.onLayoutFinished(info, true);
            }

            public void onWrite(PageRange[] pages, ParcelFileDescriptor fd, CancellationSignal sig,
                                WriteResultCallback cbw) {
                PrintedPdfDocument doc = null;
                try {
                    doc = new PrintedPdfDocument(MainActivity.this, attrs);
                    PdfDocument.Page page = doc.startPage(1);
                    Canvas c = page.getCanvas();
                    c.drawColor(Color.WHITE);
                    int pw = c.getWidth(), ph = c.getHeight();
                    float sc = Math.min((float) pw / (float) bm.getWidth(), (float) ph / (float) bm.getHeight());
                    float w = bm.getWidth() * sc, h = bm.getHeight() * sc;
                    c.drawBitmap(bm, (pw - w) / 2f, (ph - h) / 2f, null);
                    doc.finishPage(page);
                    OutputStream os = new FileOutputStream(fd.getFileDescriptor());
                    doc.writeTo(os);
                    os.flush();
                    os.close();
                    cbw.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                } catch (Exception e) {
                    try {
                        cbw.onWriteFailed(String.valueOf(e.getMessage()));
                    } catch (Exception ignored) {
                    }
                } finally {
                    if (doc != null) doc.close();
                }
            }
        }, attrs);
        postCb(cbId, "ok");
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
