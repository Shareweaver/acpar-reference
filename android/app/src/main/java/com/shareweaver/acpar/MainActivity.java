package com.shareweaver.acpar;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONException;

/** The only screen: first it asks for the server's address, then it opens and watches that server. */
public final class MainActivity extends Activity {
    private static final String CODE = "https://github.com/Shareweaver/acpar-reference/blob/main/PHONE_ALERTS.md";
    private static final String DEMO = "https://openweightsource.com/demo/";
    private static final String PRIVACY = "https://openweightsource.com/privacy";
    private LinearLayout page;
    private boolean reporting;
    private boolean sending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(page);
        setContentView(scroll);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false); // As newer phones always do.
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            }
            return insets;
        });
        show();
    }

    private void show() {
        reporting = false;
        page.removeAllViews();
        int edge = dp(20);
        page.setPadding(edge, edge, edge, edge);
        text(getString(R.string.app_name), 28);
        String address = Server.address(this);
        if (address == null) askAddress();
        else showServer(address);
    }

    private void askAddress() {
        text(getString(R.string.about), 16);
        text(getString(R.string.address_title), 20);
        text(getString(R.string.address_help), 16);
        EditText field = new EditText(this);
        field.setHint("https://");
        field.setContentDescription(getString(R.string.address_title));
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        field.setSingleLine();
        page.addView(field);
        mainButton(R.string.save, () -> {
            String address = Address.clean(field.getText().toString());
            if (address == null) {
                field.setError(getString(R.string.address_bad));
                return;
            }
            Server.saved(this).edit().putString("address", address).apply();
            show();
        });
        button(R.string.demo, () -> browse(DEMO));
        button(R.string.report, this::showReport);
        button(R.string.code, () -> browse(CODE));
        button(R.string.privacy, () -> browse(PRIVACY));
    }

    private void showServer(String address) {
        text(address, 16);
        TextView state = text("", 20);
        mainButton(R.string.open, () -> browse(address + Address.PAGE));
        text(getString(R.string.open_help), 16);
        button(R.string.check, () -> check(address, state));

        Switch watch = new Switch(this);
        watch.setText(R.string.watch);
        watch.setTextSize(16);
        watch.setMinHeight(dp(48));
        watch.setChecked(Server.saved(this).getBoolean("watch", false));
        watch.setOnCheckedChangeListener((v, on) -> watch(on));
        page.addView(watch);
        text(getString(R.string.watch_help), 14);

        text(getString(R.string.alerts_title), 20);
        text(getString(R.string.alerts_help), 16);
        button(R.string.change, () -> {
            WatchJob.set(this, false);
            Server.saved(this).edit().clear().apply();
            show();
        });
        button(R.string.report, this::showReport);
        button(R.string.code, () -> browse(CODE));
        button(R.string.privacy, () -> browse(PRIVACY));
        check(address, state);
    }

    /** Google asks every app around AI for a way to report harmful content without leaving the app. */
    private void showReport() {
        page.removeAllViews();
        reporting = true;
        text(getString(R.string.report), 24);
        text(getString(R.string.report_help), 16);
        RadioGroup kinds = new RadioGroup(this);
        for (int words : new int[] {R.string.report_ai, R.string.report_app}) {
            RadioButton kind = new RadioButton(this);
            kind.setId(View.generateViewId());
            kind.setText(words);
            kind.setTextSize(16);
            kind.setMinHeight(dp(48));
            kinds.addView(kind);
        }
        ((RadioButton) kinds.getChildAt(0)).setChecked(true);
        page.addView(kinds);
        EditText words = field(R.string.report_words, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        words.setMinLines(4);
        words.setFilters(new InputFilter[] {new InputFilter.LengthFilter(Report.LONGEST)});
        EditText email = field(R.string.report_email, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        email.setFilters(new InputFilter[] {new InputFilter.LengthFilter(160)});
        mainButton(R.string.report_send, () -> {
            String said = words.getText().toString().trim();
            if (said.isEmpty()) {
                words.setError(getString(R.string.report_empty));
                return;
            }
            RadioButton chosen = kinds.findViewById(kinds.getCheckedRadioButtonId());
            send(chosen.getText().toString(), said, email.getText().toString().trim());
        });
        button(R.string.back, this::show);
    }

    private void send(String kind, String words, String email) {
        if (sending) return;
        sending = true;
        Toast.makeText(this, R.string.report_sending, Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            boolean arrived;
            try {
                arrived = Report.send(Report.make(kind, words, email));
            } catch (JSONException e) {
                arrived = false;
            }
            boolean ok = arrived;
            runOnUiThread(() -> {
                sending = false;
                Toast.makeText(this, ok ? R.string.report_sent : R.string.report_failed, Toast.LENGTH_LONG).show();
                if (ok) show();
            });
        }).start();
    }

    private EditText field(int label, int kind) {
        text(getString(label), 16);
        EditText field = new EditText(this);
        field.setContentDescription(getString(label));
        field.setInputType(kind);
        page.addView(field);
        return field;
    }

    @Override
    public void onBackPressed() {
        if (reporting) show();
        else super.onBackPressed();
    }

    private void check(String address, TextView state) {
        state.setText(R.string.checking);
        new Thread(() -> {
            Server.State now = Server.look(getApplicationContext(), address);
            runOnUiThread(() -> state.setText(
                    now == Server.State.UP ? getString(R.string.up)
                    : now == Server.State.OFFLINE ? getString(R.string.offline)
                    : getString(R.string.down) + "\n" + getString(R.string.down_help)));
        }).start();
    }

    private void watch(boolean on) {
        if (on && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
            return;
        }
        if (on && !getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            refuse();
            return;
        }
        WatchJob.set(this, on);
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) WatchJob.set(this, true);
        else refuse();
    }

    private void refuse() {
        Toast.makeText(this, R.string.denied, Toast.LENGTH_LONG).show();
        show();
    }

    /** Chrome first, because sign-in and alerts belong to the browser where they were set up. */
    private void browse(String address) {
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(address));
        try {
            startActivity(new Intent(open).setPackage("com.android.chrome"));
        } catch (ActivityNotFoundException noChrome) {
            try {
                startActivity(open);
            } catch (ActivityNotFoundException noBrowser) {
                Toast.makeText(this, R.string.no_browser, Toast.LENGTH_LONG).show();
            }
        }
    }

    private TextView text(String words, int size) {
        TextView view = new TextView(this);
        view.setText(words);
        view.setTextSize(size);
        view.setTextColor(getColor(R.color.words));
        view.setPadding(0, dp(8), 0, dp(8));
        view.setAccessibilityHeading(size >= 20);
        page.addView(view);
        return view;
    }

    private void mainButton(int words, Runnable action) {
        Button button = button(words, action);
        button.setTextColor(getColor(R.color.on_action));
        ((GradientDrawable) ((RippleDrawable) button.getBackground()).getDrawable(0)).setColor(getColor(R.color.action));
    }

    private Button button(int words, Runnable action) {
        int blue = getColor(R.color.action);
        GradientDrawable shape = new GradientDrawable();
        shape.setCornerRadius(dp(10));
        shape.setStroke(dp(1), blue);
        GradientDrawable whole = new GradientDrawable();
        whole.setCornerRadius(dp(10));
        whole.setColor(Color.WHITE);
        Button button = new Button(this);
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(blue & 0x00FFFFFF | 0x44000000), shape, whole));
        button.setTextColor(blue);
        button.setTextSize(16);
        button.setMinHeight(dp(48));
        button.setStateListAnimator(null);
        button.setText(words);
        button.setAllCaps(false);
        button.setOnClickListener((View v) -> action.run());
        LinearLayout.LayoutParams place = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        place.setMargins(0, dp(6), 0, dp(6));
        page.addView(button, place);
        return button;
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }
}
