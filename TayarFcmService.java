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
    public static final String CHANNEL_V2 = "tayar_offer_v2";
    public static final String CHANNEL_V3 = "tayar_offer_v3";
    public static final String CHANNEL_SILENT = "tayar_silent";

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
        NotificationChannel c2 = nm.getNotificationChannel(CHANNEL_V2);
        if (c2 == null) {
            c2 = new NotificationChannel(CHANNEL_V2, "أوردرات جديدة (صوت طيّار)", NotificationManager.IMPORTANCE_HIGH);
            c2.setDescription("إشعار الأوردر الجديد — صوت طيّار");
            c2.enableLights(true);
            c2.enableVibration(true);
            c2.setVibrationPattern(new long[]{0, 400, 200, 400});
            c2.setBypassDnd(false);
            c2.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            c2.setShowBadge(true);
            Uri snd = null;
            try {
                int rid = c.getResources().getIdentifier("tayar_offer", "raw", c.getPackageName());
                if (rid != 0) snd = Uri.parse("android.resource://" + c.getPackageName() + "/" + rid);
            } catch (Exception ignored) {
            }
            if (snd == null) snd = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            try {
                AudioAttributes aa = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                c2.setSound(snd, aa);
            } catch (Exception ignored) {
            }
            nm.createNotificationChannel(c2);
        }
        NotificationChannel c4 = nm.getNotificationChannel(CHANNEL_V3);
        if (c4 == null) {
            c4 = new NotificationChannel(CHANNEL_V3, "أوردرات جديدة (رنة طيّار)", NotificationManager.IMPORTANCE_HIGH);
            c4.setDescription("إشعار الأوردر الجديد — رنة موبايل");
            c4.enableLights(true);
            c4.enableVibration(true);
            c4.setVibrationPattern(new long[]{0, 700, 250, 700});
            c4.setBypassDnd(false);
            c4.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            c4.setShowBadge(true);
            Uri snd2 = null;
            try {
                int rid2 = c.getResources().getIdentifier("tayar_ring", "raw", c.getPackageName());
                if (rid2 != 0) snd2 = Uri.parse("android.resource://" + c.getPackageName() + "/" + rid2);
            } catch (Exception ignored) {
            }
            if (snd2 == null) snd2 = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            try {
                AudioAttributes aa = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                c4.setSound(snd2, aa);
            } catch (Exception ignored) {
            }
            nm.createNotificationChannel(c4);
        }
        /* القناة القديمة (صوت «طيااار») بتتشال بعد ما الجديدة اتخلقت، عشان ميبقاش فيه قناتين لنفس الأوردر */
        try {
            if (nm.getNotificationChannel(CHANNEL_V2) != null) nm.deleteNotificationChannel(CHANNEL_V2);
        } catch (Exception ignored) {
        }
        NotificationChannel c3 = nm.getNotificationChannel(CHANNEL_SILENT);
        if (c3 == null) {
            c3 = new NotificationChannel(CHANNEL_SILENT, "أوردرات جديدة (من غير صوت)", NotificationManager.IMPORTANCE_HIGH);
            c3.setDescription("إشعار الأوردر الجديد والتطبيق مفتوح — الصوت بيطلع من التطبيق نفسه");
            c3.setSound(null, null);
            c3.enableVibration(false);
            c3.setBypassDnd(false);
            c3.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            c3.setShowBadge(true);
            nm.createNotificationChannel(c3);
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

        /* المسار الأساسي: نفتح شاشة العرض بنفسنا من الخدمة.
           أندرويد ١٠+ بيمنع بدء Activity من الخلفية إلا لو فيه «الظهور فوق التطبيقات»،
           فبنستخدمها لو موجودة — وfull-screen intent بقى خطة تانية بس. */
        boolean opened = false;
        if (!cancelled && !MainActivity.visible && canOverlay(this)) {
            try {
                startActivity(open);
                opened = true;
            } catch (Exception ignored) {
            }
        }

        /* الإشعار بيتعمل في كل الحالات: لو الشاشة فتحت يبقى تاب بديل لو النظام خبّاها،
           ولو الصلاحية ناقصة يبقى ده المسار اللي بيوصله — بصوت وضغطة تفتح الأوردر نفسه */
        String chan = (cancelled || promo) ? CHANNEL : (MainActivity.visible ? CHANNEL_SILENT : CHANNEL_V3);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, chan)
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

        /* full-screen intent خطة تانية: بنستخدمه بس لما الشاشة مفتحتش من عندنا */
        if (!cancelled && !MainActivity.visible && !opened) {
            try { b.setFullScreenIntent(pi, true); } catch (Exception ignored) { }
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
