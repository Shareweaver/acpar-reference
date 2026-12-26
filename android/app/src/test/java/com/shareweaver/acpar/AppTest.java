package com.shareweaver.acpar;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.NotificationManager;
import android.app.job.JobScheduler;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.TextView;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {29, 35})
public class AppTest {
    private final Context phone = RuntimeEnvironment.getApplication();

    @Test
    public void asksForTheAddressAndOpensIt() {
        MainActivity screen = Robolectric.setupActivity(MainActivity.class);
        EditText field = find(screen.getWindow().getDecorView(), EditText.class, null);
        field.setText("http://my-pc.example");
        tap(screen, R.string.save);
        assertNotNull(field.getError());
        assertNull(Server.address(phone));

        field.setText("https://my-pc.tail1234.ts.net/acpar/owner");
        tap(screen, R.string.save);
        assertEquals("https://my-pc.tail1234.ts.net", Server.address(phone));

        tap(screen, R.string.open);
        Intent opened = shadowOf(screen).getNextStartedActivity();
        assertEquals("https://my-pc.tail1234.ts.net/acpar/owner", opened.getDataString());
        assertEquals("com.android.chrome", opened.getPackage());

        tap(screen, R.string.change);
        assertNull(Server.address(phone));
    }

    @Test
    public void reportsHoldOnlyWhatTheOwnerWrote() throws Exception {
        Server.saved(phone).edit().putString("address", "https://my-pc.tail1234.ts.net").commit();
        MainActivity screen = Robolectric.setupActivity(MainActivity.class);
        tap(screen, R.string.report);
        EditText words = find(screen.getWindow().getDecorView(), EditText.class, null);
        tap(screen, R.string.report_send);
        assertNotNull("an empty report is not sent", words.getError());
        screen.onBackPressed();
        assertNotNull(find(screen.getWindow().getDecorView(), TextView.class, screen.getString(R.string.open)));

        String sent = Report.make("An AI said something", "It was rude.", "").toString();
        assertTrue(sent.contains("It was rude.") && sent.contains("not given"));
        assertTrue("the server's address stays on the phone", !sent.contains("my-pc"));
    }

    @Test
    public void warnsOnceAfterTwoMisses() {
        NotificationManager notices = phone.getSystemService(NotificationManager.class);
        JobScheduler jobs = phone.getSystemService(JobScheduler.class);
        WatchJob.set(phone, true);
        assertEquals(1, jobs.getAllPendingJobs().size());

        WatchJob.note(phone, Server.State.DOWN);
        WatchJob.note(phone, Server.State.OFFLINE); // The phone's own problem says nothing about the server.
        assertEquals(0, shadowOf(notices).size());
        WatchJob.note(phone, Server.State.DOWN);
        assertEquals(1, shadowOf(notices).size());

        notices.cancelAll(); // The owner swiped it away.
        WatchJob.note(phone, Server.State.DOWN);
        WatchJob.note(phone, Server.State.DOWN);
        assertEquals(0, shadowOf(notices).size());

        WatchJob.note(phone, Server.State.UP);
        WatchJob.note(phone, Server.State.DOWN);
        WatchJob.note(phone, Server.State.DOWN);
        assertEquals(1, shadowOf(notices).size());
        WatchJob.note(phone, Server.State.UP);
        assertEquals("it goes away when the server is back", 0, shadowOf(notices).size());

        WatchJob.set(phone, false);
        assertTrue(jobs.getAllPendingJobs().isEmpty());
    }

    private static void tap(MainActivity screen, int words) {
        find(screen.getWindow().getDecorView(), TextView.class, screen.getString(words)).performClick();
    }

    private static <T extends View> T find(View view, Class<T> kind, String words) {
        if (kind.isInstance(view) && (words == null || words.contentEquals(((TextView) view).getText()))) return kind.cast(view);
        if (view instanceof ViewGroup group) {
            for (int i = 0; i < group.getChildCount(); i++) {
                T found = find(group.getChildAt(i), kind, words);
                if (found != null) return found;
            }
        }
        return null;
    }
}
