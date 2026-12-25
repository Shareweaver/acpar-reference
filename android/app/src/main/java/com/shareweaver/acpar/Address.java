package com.shareweaver.acpar;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/** The address of the owner's server. */
final class Address {
    static final String PAGE = "/acpar/owner";

    private Address() {}

    /** What the owner typed or pasted, as https://host or https://host:port. Null if it is not a full https address. */
    static String clean(String typed) {
        String text = typed.trim();
        if (!text.contains("://")) text = "https://" + text;
        try {
            URI uri = new URI(text);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || !host.contains(".") || uri.getUserInfo() != null) return null;
            int port = uri.getPort();
            if (port == 0 || port > 65535) return null;
            return "https://" + host.toLowerCase(Locale.ROOT) + (port == -1 || port == 443 ? "" : ":" + port);
        } catch (URISyntaxException e) {
            return null;
        }
    }
}
