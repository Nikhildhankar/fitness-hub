import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import { db, pool, sql } from '../src/db/db.js';
import { withUserContext, withoutUserContext } from '../src/db/tenant.js';
import { migrate } from '../src/db/migrate.js';

describe('Row-Level Security (RLS) & Multi-Tenant Isolation (SECURITY S-21, S-23)', () => {
  let userAId;
  let userBId;
  let injuryAId;

  beforeAll(async () => {
    await migrate();

    userAId = crypto.randomUUID();
    userBId = crypto.randomUUID();

    // Create User A and User B
    await sql`
      INSERT INTO users (id, email, password_hash, dob_enc)
      VALUES 
        (${userAId}, ${`userA_${Date.now()}@test.local`}, 'dummy_hash_a', ${Buffer.from('dummy_dob_a')}),
        (${userBId}, ${`userB_${Date.now()}@test.local`}, 'dummy_hash_b', ${Buffer.from('dummy_dob_b')})
    `.execute(db);
  });

  afterAll(async () => {
    // Cleanup users (cascades to all user-owned tables)
    if (userAId && userBId) {
      await sql`DELETE FROM users WHERE id IN (${userAId}, ${userBId})`.execute(db);
    }
    await pool.end();
  });

  it('allows User A to insert and query their own injury records', async () => {
    injuryAId = crypto.randomUUID();

    const inserted = await withUserContext(userAId, async (trx) => {
      const res = await sql`
        INSERT INTO injuries (id, user_id, area, side, severity, status)
        VALUES (${injuryAId}, ${userAId}, 'knee_l', 'left', 5, 'active')
        RETURNING id, area, severity
      `.execute(trx);
      return res.rows[0];
    });

    expect(inserted).toBeDefined();
    expect(inserted.id).toBe(injuryAId);

    // Query back as User A
    const queried = await withUserContext(userAId, async (trx) => {
      const res = await sql`SELECT id, area FROM injuries WHERE id = ${injuryAId}`.execute(trx);
      return res.rows;
    });

    expect(queried.length).toBe(1);
    expect(queried[0].id).toBe(injuryAId);
  });

  it('prevents User B from viewing User A injuries (full table scan returns 0 rows)', async () => {
    const userBInjuries = await withUserContext(userBId, async (trx) => {
      const res = await sql`SELECT * FROM injuries`.execute(trx);
      return res.rows;
    });

    expect(userBInjuries.length).toBe(0);
  });

  it('prevents User B from viewing User A injury by explicit ID lookup', async () => {
    const userBTargeted = await withUserContext(userBId, async (trx) => {
      const res = await sql`SELECT * FROM injuries WHERE id = ${injuryAId}`.execute(trx);
      return res.rows;
    });

    expect(userBTargeted.length).toBe(0);
  });

  it('prevents User B from updating User A injury records', async () => {
    const updateResult = await withUserContext(userBId, async (trx) => {
      const res = await sql`
        UPDATE injuries
        SET severity = 10
        WHERE id = ${injuryAId}
        RETURNING id
      `.execute(trx);
      return res.rows;
    });

    expect(updateResult.length).toBe(0);

    // Verify User A injury remained unchanged
    const verifyUserA = await withUserContext(userAId, async (trx) => {
      const res = await sql`SELECT severity FROM injuries WHERE id = ${injuryAId}`.execute(trx);
      return res.rows[0];
    });

    expect(verifyUserA.severity).toBe(5);
  });

  it('prevents User B from deleting User A injury records', async () => {
    const deleteResult = await withUserContext(userBId, async (trx) => {
      const res = await sql`
        DELETE FROM injuries
        WHERE id = ${injuryAId}
        RETURNING id
      `.execute(trx);
      return res.rows;
    });

    expect(deleteResult.length).toBe(0);

    // Verify User A injury still exists
    const verifyUserA = await withUserContext(userAId, async (trx) => {
      const res = await sql`SELECT id FROM injuries WHERE id = ${injuryAId}`.execute(trx);
      return res.rows;
    });

    expect(verifyUserA.length).toBe(1);
  });

  it('returns 0 rows when queried outside user context (fail-closed default)', async () => {
    const unauthedQuery = await withoutUserContext(async (trx) => {
      const res = await sql`SELECT * FROM injuries`.execute(trx);
      return res.rows;
    });
    expect(unauthedQuery.length).toBe(0);
  });

  it('enforces append-only constraints on consent_ledger for app role', async () => {
    // 1. Insert consent entry as User A under app role
    await withUserContext(userAId, async (trx) => {
      await sql`SET LOCAL ROLE app`.execute(trx);
      await sql`
        INSERT INTO consent_ledger (user_id, type, version, granted)
        VALUES (${userAId}, 'health_data', '1.0', true)
      `.execute(trx);
    });

    // 2. Attempt UPDATE on consent_ledger under app role (must fail with permission denied)
    await expect(
      withUserContext(userAId, async (trx) => {
        await sql`SET LOCAL ROLE app`.execute(trx);
        await sql`
          UPDATE consent_ledger
          SET granted = false
          WHERE user_id = ${userAId}
        `.execute(trx);
      })
    ).rejects.toThrow();

    // 3. Attempt DELETE on consent_ledger under app role (must fail with permission denied)
    await expect(
      withUserContext(userAId, async (trx) => {
        await sql`SET LOCAL ROLE app`.execute(trx);
        await sql`
          DELETE FROM consent_ledger
          WHERE user_id = ${userAId}
        `.execute(trx);
      })
    ).rejects.toThrow();
  });

  it('verifies that the app role is NOT the table owner and cannot bypass RLS (SECURITY S-21, Phase F Gate)', async () => {
    // 1. Verify table owner in pg_tables is not 'app'
    const tableOwnerRes = await sql`
      SELECT tablename, tableowner
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename IN ('injuries', 'consent_ledger', 'progress_photos', 'users')
    `.execute(db);

    expect(tableOwnerRes.rows.length).toBeGreaterThanOrEqual(3);
    for (const row of tableOwnerRes.rows) {
      expect(row.tableowner).not.toBe('app');
    }

    // 2. Under app role with User B context, cannot query User A's injury
    const queryUnderAppRole = await withUserContext(userBId, async (trx) => {
      await sql`SET LOCAL ROLE app`.execute(trx);
      const res = await sql`SELECT * FROM injuries WHERE id = ${injuryAId}`.execute(trx);
      return res.rows;
    });
    expect(queryUnderAppRole.length).toBe(0);

    // 3. Verify FORCE ROW LEVEL SECURITY is enabled on user-owned tables
    const rlsCatalogRes = await sql`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class
      WHERE relname IN ('injuries', 'consent_ledger', 'progress_photos', 'check_ins')
    `.execute(db);

    expect(rlsCatalogRes.rows.length).toBeGreaterThanOrEqual(4);
    for (const row of rlsCatalogRes.rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });
});

