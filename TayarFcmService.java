package com.apdla.tayar;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class TayarFcmService extends FirebaseMessagingService {

    public static final String CHANNEL = "tayar_full";

    public static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
        if (ch == null) {
            ch = new NotificationChannel(CHANNEL, "أوردرات جديدة", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("إشعار الأوردر الجديد — بيغطي الشاشة");
            ch.enableLights(true);
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 400, 200, 400});
            ch.setBypassDnd(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setShowBadge(true);
            try {
                AudioAttributes aa = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), aa);
            } catch (Exception ignored) {
            }
            nm.createNotificationChannel(ch);
        }
    }

    /* صلاحية «الظهور فوق التطبيقات الأخرى» — لو موجودة بنفتح الشاشة على طول حتى والتطبيق في الخلفية */
    public static boolean canOverlay(Context c) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
            return Settings.canDrawOverlays(c);
        } catch (Exception e) {
            return false;
        }
    }

    /* الجلسة: إشعارات الأوردرات متتفتحش ولا تظهر لو الجهاز مش مسجل دخول */
    public static boolean signedIn(Context c) {
        try {
            return c.getSharedPreferences("tayar_prefs", Context.MODE_PRIVATE).getBoolean("signed_in", true);
        } catch (Exception e) {
            return true;
        }
    }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        String title = d.get("title");
        String body = d.get("body");
        String oid = d.get("order_id");
        String kind = d.get("kind");
        boolean promo = "marketing".equals(kind) || "promo".equals(kind) || "news".equals(kind);
        if (!promo && !signedIn(this)) return;
        if (title == null || title.isEmpty()) title = "أوردر جديد";
        if (body == null) body = "";
        ensureChannel(this);

        try {
            if (oid != null && !oid.isEmpty()) {
                getSharedPreferences("tayar_prefs", Context.MODE_PRIVATE).edit().putString("pending_order", oid).apply();
            }
        } catch (Exception ignored) {
        }

        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (oid != null && !oid.isEmpty()) {
            open.setData(Uri.parse("https://tayarbanha.pages.dev/?order=" + oid));
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, oid == null ? 0 : oid.hashCode(), open, flags);

        boolean cancelled = "order_cancelled".equals(kind);

        /* لو معاه صلاحية الظهور فوق التطبيقات: الشاشة تفتح على طول بدل ما تستنى النظام */
        if (!cancelled && !MainActivity.visible && canOverlay(this)) {
            try {
                startActivity(open);
                return;
            } catch (Exception ignored) {
            }
        }

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_tayar)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(cancelled ? NotificationCompat.CATEGORY_STATUS : NotificationCompat.CATEGORY_CALL)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true)
                .setContentIntent(pi);

        /* الإشعار اللي بيغطي الشاشة: النظام بيستخدمه لما الشاشة مقفولة أو التطبيق مش قدام المستخدم */
        if (!cancelled) {
            b.setFullScreenIntent(pi, true);
        }

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        try {
            getSharedPreferences("tayar_prefs", Context.MODE_PRIVATE).edit().putString("fcm_token", token).apply();
        } catch (Exception ignored) {
        }
    }
}
