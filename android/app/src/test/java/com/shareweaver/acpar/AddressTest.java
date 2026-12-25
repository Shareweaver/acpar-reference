package com.shareweaver.acpar;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class AddressTest {
    @Test
    public void keepsOnlyTheServer() {
        assertEquals("https://my-pc.tail1234.ts.net", Address.clean(" https://My-PC.tail1234.ts.net/acpar/owner?x=1#y "));
        assertEquals("https://my-pc.tail1234.ts.net", Address.clean("my-pc.tail1234.ts.net"));
        assertEquals("https://my-pc.tail1234.ts.net:8443", Address.clean("https://my-pc.tail1234.ts.net:8443/"));
        assertEquals("https://ai.example.com", Address.clean("https://ai.example.com:443"));
    }

    @Test
    public void refusesAnythingElse() {
        for (String bad : new String[] {"", "hello", "http://my-pc.tail1234.ts.net", "https://", "https://my pc.net", "https://real.example@evil.example", "javascript://a.b/%0aalert(1)", "https://a.b:99999", "file:///etc/hosts"}) {
            assertNull(bad, Address.clean(bad));
        }
    }
}
