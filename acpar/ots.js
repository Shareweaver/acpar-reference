/**
 * OpenTimestamps: ask public calendar servers to commit a digest to Bitcoin.
 *
 * A new stamp is only a calendar's PROMISE. Bitcoin confirmation takes hours:
 * run `ots upgrade` and then `ots verify` on the file later.
 */

import { hexToBytes } from './core.js';

export const OTS_CALENDARS = [
  'https://a.pool.opentimestamps.org/digest',
  'https://b.pool.opentimestamps.org/digest',
  'https://alice.btc.calendar.opentimestamps.org/digest',
];

// "\0OpenTimestamps\0\0Proof\0" + magic, major version 1, then the SHA-256 file-hash tag.
const HEADER = hexToBytes('004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294' + '01' + '08');

/** Calendars reply with a bare timestamp. A valid .ots file needs the header and digest first. */
export function buildOtsFile(digest, calendarReply) {
  const out = new Uint8Array(HEADER.length + digest.length + calendarReply.length);
  out.set(HEADER);
  out.set(digest, HEADER.length);
  out.set(calendarReply, HEADER.length + digest.length);
  return out;
}

export async function stamp(digest, calendars = OTS_CALENDARS) {
  for (const calendar of calendars) {
    try {
      const res = await fetch(calendar, {
        method: 'POST',
        headers: { Accept: 'application/vnd.opentimestamps.v1', 'User-Agent': 'acpar-anchor/1' },
        body: digest,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { calendar, ots: buildOtsFile(digest, new Uint8Array(await res.arrayBuffer())) };
    } catch {
      // Try the next calendar.
    }
  }
  return null;
}
