package com.shareweaver.acpar;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;

/** What this phone remembers about the server, and whether the server answers. */
final class Server {
    enum State { UP, DOWN, OFFLINE }

    private Server() {}

    static SharedPreferences saved(Context context) {
        return context.getSharedPreferences("server", Context.MODE_PRIVATE);
    }

    static String address(Context context) {
        return saved(context).getString("address", null);
    }

    /** Asks for the sign-in page, without signing in. Not on the main thread. */
    static State look(Context context, String address) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(address + Address.PAGE).openConnection();
            connection.setConnectTimeout(15_000);
            connection.setReadTimeout(15_000);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            if (connection.getResponseCode() == 200) return State.UP;
        } catch (IOException e) {
            // Below: is it the phone or the server?
        } finally {
            if (connection != null) connection.disconnect();
        }
        ConnectivityManager networks = context.getSystemService(ConnectivityManager.class);
        NetworkCapabilities now = networks.getNetworkCapabilities(networks.getActiveNetwork());
        return now != null && now.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ? State.DOWN : State.OFFLINE;
    }
}
