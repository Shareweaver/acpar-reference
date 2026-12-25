package com.shareweaver.acpar;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

/** Looks now and then whether the server answers, and tells the owner once when it does not. */
public final class WatchJob extends JobService {
    private static final int ID = 1;
    private static final String CHANNEL = "down";
    private static final int MISSES = 2; // One miss can be a short break in the connection.

    static void set(Context context, boolean on) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        Server.saved(context).edit().putBoolean("watch", on).putInt("missed", 0).apply();
        context.getSystemService(NotificationManager.class).cancel(ID);
        if (!on) {
            jobs.cancel(ID);
            return;
        }
        createChannel(context);
        jobs.schedule(new JobInfo.Builder(ID, new ComponentName(context, WatchJob.class))
                .setPeriodic(JobInfo.getMinPeriodMillis())
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build());
    }

    static void createChannel(Context context) {
        context.getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, context.getString(R.string.channel), NotificationManager.IMPORTANCE_HIGH));
    }

    @Override
    public boolean onStartJob(JobParameters job) {
        String address = Server.address(this);
        if (address == null) return false;
        new Thread(() -> {
            Server.State state = Server.look(this, address);
            // The owner may have changed the address or switched this off in the meantime.
            if (address.equals(Server.address(this)) && Server.saved(this).getBoolean("watch", false)) note(this, state);
            jobFinished(job, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return false; // The next look comes by itself.
    }

    static void note(Context context, Server.State state) {
        if (state == Server.State.OFFLINE) return;
        NotificationManager notices = context.getSystemService(NotificationManager.class);
        int missed = state == Server.State.UP ? 0 : Math.min(Server.saved(context).getInt("missed", 0) + 1, MISSES + 1);
        Server.saved(context).edit().putInt("missed", missed).apply();
        if (missed == 0) notices.cancel(ID);
        if (missed != MISSES) return;
        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        String help = context.getString(R.string.down_help);
        notices.notify(ID, new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.notice)
                .setContentTitle(context.getString(R.string.down_title))
                .setContentText(help)
                .setStyle(new Notification.BigTextStyle().bigText(help))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
    }
}
