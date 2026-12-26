package com.shareweaver.acpar;

import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** The only thing this app ever sends to its makers: a report that the owner wrote and sent. */
final class Report {
    private static final String TO = "https://openweightsource.com/api/brief";
    static final int LONGEST = 1200;

    private Report() {}

    /** Exactly what is sent. It names neither the server nor the phone. */
    static JSONObject make(String kind, String words, String email) throws JSONException {
        String version = BuildConfig.VERSION_NAME;
        return new JSONObject()
                .put("name", "Report from the Android app")
                .put("email", email.isEmpty() ? "not given" : email)
                .put("recommendedPath", "app-report")
                .put("notes", "[" + kind + "] " + words)
                .put("summaryText", "Report from the ACPAR Android app " + version + "\nAbout: " + kind + "\nAnswer to: " + (email.isEmpty() ? "not given" : email) + "\n\n" + words);
    }

    /** True if it arrived. Not on the main thread. */
    static boolean send(JSONObject report) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(TO).openConnection();
            connection.setConnectTimeout(15_000);
            connection.setReadTimeout(15_000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);
            try (OutputStream out = connection.getOutputStream()) {
                out.write(report.toString().getBytes(StandardCharsets.UTF_8));
            }
            return connection.getResponseCode() == 200;
        } catch (IOException e) {
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
