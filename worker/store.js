/** Registry storage on Cloudflare D1. */

const PUBLIC = 'seq, created_at, event_type, did, leaf, leaf_hash, merkle_root';

export function d1Store(db) {
  return {
    getAgent: (did) => db.prepare('SELECT * FROM acpar1_agents WHERE did = ?').bind(did).first(),
    lastEntry: () => db.prepare('SELECT * FROM acpar1_log ORDER BY seq DESC LIMIT 1').first(),

    /** Both writes happen together or not at all. */
    async append(e, profile) {
      const log = db
        .prepare(
          `INSERT INTO acpar1_log (seq, created_at, event_type, did, leaf, leaf_hash, merkle_root, peaks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(e.seq, e.created_at, e.event_type, e.did, e.leaf, e.leaf_hash, e.merkle_root, e.peaks);
      const agent = profile
        ? db
            .prepare("INSERT INTO acpar1_agents (did, created_at, profile, status) VALUES (?, ?, ?, 'active')")
            .bind(e.did, e.created_at, profile)
        : db.prepare("UPDATE acpar1_agents SET status = 'revoked' WHERE did = ?").bind(e.did);
      try {
        await db.batch([log, agent]);
        return true;
      } catch (err) {
        if (/UNIQUE|constraint/i.test(String(err))) return false;
        throw err;
      }
    },

    async claimNonce(key, expiresAt) {
      const res = await db
        .prepare('INSERT INTO acpar1_nonces (nonce_key, expires_at) VALUES (?, ?) ON CONFLICT DO NOTHING')
        .bind(key, expiresAt)
        .run();
      return res.meta.changes === 1;
    },

    async stats() {
      const row = await db
        .prepare("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'active'), 0) AS active FROM acpar1_agents")
        .first();
      return { total: row.total, active: row.active, revoked: row.total - row.active };
    },
    recent: async (limit) =>
      (await db.prepare(`SELECT ${PUBLIC} FROM acpar1_log ORDER BY seq DESC LIMIT ?`).bind(limit).all()).results,
    entries: async (start, limit) =>
      (await db.prepare(`SELECT ${PUBLIC} FROM acpar1_log WHERE seq >= ? ORDER BY seq LIMIT ?`).bind(start, limit).all())
        .results,
    leafHashes: async (size) =>
      (
        await db.prepare('SELECT leaf_hash FROM acpar1_log WHERE seq <= ? ORDER BY seq').bind(size).all()
      ).results.map((r) => r.leaf_hash),
  };
}
