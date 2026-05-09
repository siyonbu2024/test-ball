/**
 * End-to-end test: 8-team tournament — registration → all rounds → champion
 *
 * Usage:
 *   node test_8team_tournament.mjs
 *
 * Environment variables (optional):
 *   API_URL           backend URL          (default: http://localhost:3000)
 *   INTERNAL_SECRET   x-internal-secret    (default: change-this-to-a-random-secret)
 *   ENTRY_FEE         entry fee per player (default: 100)
 *   PLATFORM_FEE_PCT  platform fee %       (default: 5)
 */

const API_URL = process.env.API_URL || 'http://localhost:3000';
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'change-this-to-a-random-secret';
const ENTRY_FEE = Number(process.env.ENTRY_FEE || 100);
const PLATFORM_FEE_PCT = Number(process.env.PLATFORM_FEE_PCT || 5);

const PASS = 'Test@12345';
const ts = Date.now();
const USERS = Array.from({ length: 8 }, (_, i) => ({
    username: `t8p${i + 1}_${ts}`,
    password: PASS,
}));

// ─── helpers ──────────────────────────────────────────────────────────────────

let passCount = 0;
let failCount = 0;
const failLog = [];

function pass(label) {
    console.log(`  ✅ ${label}`);
    passCount++;
}

function fail(label, detail) {
    const msg = detail !== undefined ? `${label} → ${JSON.stringify(detail)}` : label;
    console.error(`  ❌ ${msg}`);
    failLog.push(msg);
    failCount++;
}

function section(title) {
    console.log(`\n${'─'.repeat(62)}`);
    console.log(`  ${title}`);
    console.log('─'.repeat(62));
}

async function api(method, path, body, token, internalSecret) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (internalSecret) headers['x-internal-secret'] = internalSecret;

    const res = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    let data;
    try { data = await res.json(); } catch { data = {}; }
    return { status: res.status, data };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── main ─────────────────────────────────────────────────────────────────────

async function run() {
    console.log('\n╔══════════════════════════════════════════════════════════╗');
    console.log('║   8-TEAM TOURNAMENT END-TO-END TEST                      ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log(`  API: ${API_URL}   entry_fee: ${ENTRY_FEE}   platform_fee: ${PLATFORM_FEE_PCT}%`);

    // ── 1. Backend health ─────────────────────────────────────────────────────
    section('1. Backend connectivity');
    try {
        await fetch(`${API_URL}/auth/me`, { signal: AbortSignal.timeout(5000) });
        pass('Backend reachable');
    } catch (e) {
        fail('Backend unreachable — start it first: cd apps/backend && npm run start:dev', e.message);
        process.exit(1);
    }

    // ── 2. Admin login ────────────────────────────────────────────────────────
    section('2. Admin login');
    const adminRes = await api('POST', '/auth/login', { username: 'admin', password: 'admin123' });
    const adminToken = adminRes.data?.access_token;
    const adminId = adminRes.data?.user?.id;
    if (!adminToken) {
        fail('Admin login — run seed first: cd apps/backend && npm run seed', adminRes.data);
        process.exit(1);
    }
    pass(`Admin login OK (id: ${adminId})`);

    // ── 3. Register 8 players ─────────────────────────────────────────────────
    section('3. Register 8 test players');
    const players = [];
    for (const u of USERS) {
        let r = await api('POST', '/auth/register', u);
        if (r.status !== 201 && r.status !== 200) {
            // May already exist — try login
            r = await api('POST', '/auth/login', u);
        }
        const token = r.data?.access_token;
        const userId = r.data?.user?.id;
        if (!token || !userId) {
            fail(`Register ${u.username}`, r.data);
            continue;
        }
        players.push({ username: u.username, token, userId });
        pass(`Registered ${u.username} (id: ${userId})`);
    }

    if (players.length < 8) {
        fail(`Only ${players.length}/8 players registered — aborting`);
        process.exit(1);
    }

    // ── 4. Top-up wallets ─────────────────────────────────────────────────────
    section('4. Admin tops up player wallets');
    for (const p of players) {
        const r = await api('POST', '/admin/adjust-balance', {
            user_id: p.userId,
            amount: ENTRY_FEE * 10,
            remark: 'Test tournament top-up',
        }, adminToken);
        if (r.data?.success) pass(`${p.username} topped up +${ENTRY_FEE * 10}`);
        else fail(`Top-up ${p.username}`, r.data);
    }

    // ── 5. Create tournament ──────────────────────────────────────────────────
    section('5. Create 8-player tournament');
    const tName = `8-Team Test ${ts}`;
    const cr = await api('POST', '/tournaments', {
        name: tName,
        mode: 'TOURNAMENT',
        entry_fee: ENTRY_FEE,
        max_participants: 8,
        platform_fee_percent: PLATFORM_FEE_PCT,
        is_non_cash_prize: false,
        prize_description: null,
    }, adminToken);

    const tournamentId = cr.data?.id;
    if (!tournamentId) {
        fail('Create tournament', cr.data);
        process.exit(1);
    }
    pass(`Tournament created: "${tName}" (id: ${tournamentId})`);

    // ── 6. 8 players join ─────────────────────────────────────────────────────
    section('6. All 8 players join tournament');
    let joined = 0;
    for (const p of players) {
        const r = await api('POST', `/tournaments/${tournamentId}/join`, {}, p.token);
        if (r.data?.success) { pass(`${p.username} joined`); joined++; }
        else fail(`${p.username} join failed`, r.data);
        await sleep(80);
    }
    if (joined < 8) { fail(`Only ${joined}/8 joined — aborting`); process.exit(1); }

    // Verify participant count via admin endpoint
    const td = await api('GET', `/tournaments/${tournamentId}`, null, adminToken);
    const pCount = td.data?.participants?.length ?? td.data?.participants_count;
    if (pCount === 8) pass('Tournament shows 8 participants');
    else fail('Participant count should be 8', { got: pCount });

    // Verify entry fee deducted from one player
    const sampleW = await api('GET', `/wallet/${players[0].userId}/balance`, null, players[0].token);
    const balAfterJoin = sampleW.data?.balance;
    const expectedAfterJoin = ENTRY_FEE * 10 - ENTRY_FEE; // topup - join
    if (Math.abs(balAfterJoin - expectedAfterJoin) < 0.01) {
        pass(`Entry fee deducted from ${players[0].username}: balance=${balAfterJoin} (expected ${expectedAfterJoin})`);
    } else {
        fail(`Entry fee deduction mismatch for ${players[0].username}`, { got: balAfterJoin, expected: expectedAfterJoin });
    }

    // ── 7. Start tournament ───────────────────────────────────────────────────
    section('7. Admin starts tournament');
    const sr = await api('POST', `/tournaments/${tournamentId}/start`, {}, adminToken);
    if (sr.data?.success) pass(`Tournament started — status: ${sr.data.status}`);
    else { fail('Start tournament', sr.data); process.exit(1); }
    await sleep(400);

    // ── 8. Round 1 — verify sub-matches ──────────────────────────────────────
    section('8. Verify Round 1 (Quarterfinals) — 4 sub-matches');
    const r1Map = new Map(); // matchId → { match, playerA, playerB }

    for (const p of players) {
        const r = await api('GET', '/matchmaking/active-match', null, p.token);
        const m = r.data?.match;
        if (!m) { fail(`${p.username}: no active match after tournament start`, r.data); continue; }

        const mid = String(m.id || m._id);
        if (!r1Map.has(mid)) r1Map.set(mid, { match: m, pair: [] });
        r1Map.get(mid).pair.push(p);
    }

    console.log(`\n  Round 1 sub-matches found: ${r1Map.size}  (expected 4)`);
    if (r1Map.size === 4) pass('4 Round-1 sub-matches created');
    else fail('Expected 4 Round-1 sub-matches', { got: r1Map.size });

    for (const [mid, { match, pair }] of r1Map) {
        const short = mid.slice(-6);
        console.log(`    [${short}] Round 1  ${pair.map(p => p.username).join(' vs ')}`);

        if (pair.length === 2) pass(`Sub-match ${short}: 2 players`);
        else fail(`Sub-match ${short}: expected 2 players`, { got: pair.length });

        if (match.status === 'PENDING') pass(`Sub-match ${short}: status PENDING`);
        else fail(`Sub-match ${short}: status should be PENDING`, match.status);

        if (match.bracket_info?.round === 1) pass(`Sub-match ${short}: round=1`);
        else fail(`Sub-match ${short}: round should be 1`, match.bracket_info);

        if (match.bracket_info?.total_players === 8) pass(`Sub-match ${short}: total_players=8`);
        else fail(`Sub-match ${short}: total_players should be 8`, match.bracket_info?.total_players);

        if (match.bracket_info?.is_sub_match === true) pass(`Sub-match ${short}: is_sub_match=true`);
        else fail(`Sub-match ${short}: is_sub_match should be true`);

        const hasTournCtx = !!(match.bracket_info?.tournament_name);
        if (hasTournCtx) pass(`Sub-match ${short}: tournament_name propagated`);
        else fail(`Sub-match ${short}: tournament_name missing from bracket_info`);
    }

    // ── 9. Simulate Round 1 (advance-bracket for all 4 matches) ──────────────
    section('9. Simulate Round 1 — advance all 4 quarterfinal matches');
    const r1Winners = [];
    let r1AdvanceOk = true;

    for (const [mid, { pair }] of r1Map) {
        const [winner, loser] = pair;
        if (!winner || !loser) { fail(`Cannot simulate ${mid.slice(-6)}: need 2 players`); r1AdvanceOk = false; continue; }

        const r = await api('POST', '/matchmaking/advance-bracket', {
            match_id: mid,
            winner_id: winner.userId,
            final_score: { [winner.userId]: 3, [loser.userId]: 1 },
        }, null, INTERNAL_SECRET);

        if (r.data?.success) {
            pass(`QF ${mid.slice(-6)}: ${winner.username} wins  bracketComplete=${r.data.bracket_complete}`);
            if (r.data.bracket_complete === true) {
                fail(`QF ${mid.slice(-6)}: bracketComplete should be false after Round 1`);
            }
            r1Winners.push(winner);
        } else {
            fail(`Advance QF ${mid.slice(-6)}`, r.data);
            r1AdvanceOk = false;
        }
        await sleep(150);
    }

    if (r1Winners.length === 4) pass('4 Round-1 winners collected');
    else fail('Expected 4 Round-1 winners', { got: r1Winners.length });

    await sleep(900); // wait for last advanceBracket to create Round 2

    // ── 10. Verify Round 2 (Semifinals) ──────────────────────────────────────
    section('10. Verify Round 2 (Semifinals) — 2 sub-matches');
    const r2Map = new Map();

    for (const w of r1Winners) {
        const r = await api('GET', '/matchmaking/active-match', null, w.token);
        const m = r.data?.match;
        if (!m) {
            fail(`${w.username} (R1 winner): no active match — STUCK BUG?`, r.data);
            continue;
        }
        if (m.bracket_info?.round !== 2) {
            fail(`${w.username}: expected Round 2, got Round ${m.bracket_info?.round}`, m.bracket_info);
            continue;
        }
        const mid = String(m.id || m._id);
        if (!r2Map.has(mid)) r2Map.set(mid, { match: m, pair: [] });
        r2Map.get(mid).pair.push(w);
    }

    console.log(`\n  Round 2 sub-matches found: ${r2Map.size}  (expected 2)`);
    if (r2Map.size === 2) pass('2 Round-2 semi-final sub-matches created');
    else fail('Expected 2 Round-2 sub-matches', { got: r2Map.size, hint: 'Race condition or advanceBracket bug' });

    for (const [mid, { match, pair }] of r2Map) {
        const short = mid.slice(-6);
        console.log(`    [${short}] Semi  ${pair.map(p => p.username).join(' vs ')}`);

        if (pair.length === 2) pass(`Semi ${short}: 2 players`);
        else fail(`Semi ${short}: expected 2 players`, { got: pair.length });

        if (match.bracket_info?.round === 2) pass(`Semi ${short}: round=2`);
        else fail(`Semi ${short}: round should be 2`, match.bracket_info?.round);

        if (match.bracket_info?.total_players === 8) pass(`Semi ${short}: total_players=8`);
        else fail(`Semi ${short}: total_players should still be 8`, match.bracket_info?.total_players);

        const hasTournCtx = !!(match.bracket_info?.tournament_name);
        if (hasTournCtx) pass(`Semi ${short}: tournament context propagated to Round 2`);
        else fail(`Semi ${short}: tournament context LOST in Round 2`, match.bracket_info);

        const hasFee = match.bracket_info?.platform_fee_percent !== undefined;
        if (hasFee) pass(`Semi ${short}: platform_fee_percent propagated`);
        else fail(`Semi ${short}: platform_fee_percent missing from Round 2`);
    }

    // ── 11. Simulate Round 2 (Semifinals) ────────────────────────────────────
    section('11. Simulate Round 2 — advance both semifinal matches');
    const r2Winners = [];

    for (const [mid, { pair }] of r2Map) {
        const [winner, loser] = pair;
        if (!winner || !loser) { fail(`Cannot simulate semi ${mid.slice(-6)}`); continue; }

        const r = await api('POST', '/matchmaking/advance-bracket', {
            match_id: mid,
            winner_id: winner.userId,
            final_score: { [winner.userId]: 4, [loser.userId]: 2 },
        }, null, INTERNAL_SECRET);

        if (r.data?.success) {
            pass(`SF ${mid.slice(-6)}: ${winner.username} wins  bracketComplete=${r.data.bracket_complete}`);
            if (r.data.bracket_complete === true) {
                fail(`SF ${mid.slice(-6)}: bracketComplete should be false after Round 2`);
            }
            r2Winners.push(winner);
        } else {
            fail(`Advance SF ${mid.slice(-6)}`, r.data);
        }
        await sleep(150);
    }

    if (r2Winners.length === 2) pass('2 Round-2 winners (finalists) collected');
    else fail('Expected 2 finalists', { got: r2Winners.length });

    await sleep(900); // wait for Round 3 creation

    // ── 12. Verify Round 3 (Grand Final) ─────────────────────────────────────
    section('12. Verify Round 3 — Grand Final');
    const r3Map = new Map();

    for (const finalist of r2Winners) {
        const r = await api('GET', '/matchmaking/active-match', null, finalist.token);
        const m = r.data?.match;
        if (!m) {
            fail(`${finalist.username} (finalist): no active match — STUCK BUG?`, r.data);
            continue;
        }
        if (m.bracket_info?.round !== 3) {
            fail(`${finalist.username}: expected Round 3, got Round ${m.bracket_info?.round}`, m.bracket_info);
            continue;
        }
        const mid = String(m.id || m._id);
        if (!r3Map.has(mid)) r3Map.set(mid, { match: m, pair: [] });
        r3Map.get(mid).pair.push(finalist);
    }

    console.log(`\n  Round 3 sub-matches found: ${r3Map.size}  (expected 1)`);
    if (r3Map.size === 1) pass('Grand Final sub-match created');
    else fail('Expected exactly 1 Grand Final sub-match', { got: r3Map.size });

    let finalMid = null, finalPair = [], finalMatch = null;
    for (const [mid, { match, pair }] of r3Map) {
        finalMid = mid;
        finalPair = pair;
        finalMatch = match;
        const short = mid.slice(-6);
        console.log(`    [${short}] Final  ${pair.map(p => p.username).join(' vs ')}`);

        if (pair.length === 2) pass(`Final ${short}: 2 finalists`);
        else fail(`Final ${short}: expected 2 finalists`, { got: pair.length });

        if (match.status === 'PENDING') pass(`Final ${short}: status PENDING`);
        else fail(`Final ${short}: status should be PENDING`, match.status);

        if (match.bracket_info?.total_players === 8) pass(`Final ${short}: total_players=8 (prize uses all 8 entries)`);
        else fail(`Final ${short}: total_players should be 8`, match.bracket_info?.total_players);

        const hasTournCtx = !!(match.bracket_info?.tournament_name);
        if (hasTournCtx) pass(`Final ${short}: tournament context propagated to Round 3`);
        else fail(`Final ${short}: tournament context LOST in Round 3 — prize claim may fail`, match.bracket_info);
    }

    // ── 13. Simulate Grand Final ──────────────────────────────────────────────
    section('13. Simulate Grand Final — advance to champion');
    if (!finalMid || finalPair.length < 2) {
        fail('Cannot simulate final — missing data');
    } else {
        const [champion, runnerUp] = finalPair;

        // Record champion balance before final
        const wBefore = await api('GET', `/wallet/${champion.userId}/balance`, null, champion.token);
        const balBefore = wBefore.data?.balance ?? null;

        const r = await api('POST', '/matchmaking/advance-bracket', {
            match_id: finalMid,
            winner_id: champion.userId,
            final_score: { [champion.userId]: 5, [runnerUp.userId]: 3 },
        }, null, INTERNAL_SECRET);

        if (!r.data?.success) {
            fail('Advance Grand Final', r.data);
        } else {
            pass(`Final advanced: ${champion.username} is champion`);

            // bracket_complete must be true
            if (r.data.bracket_complete === true) pass('bracket_complete = true ✓');
            else fail('bracket_complete should be true after final', r.data.bracket_complete);

            // Prize amount check
            const expectedPool = ENTRY_FEE * 8;
            const expectedPrize = expectedPool * (1 - PLATFORM_FEE_PCT / 100);
            const returnedPrize = r.data.prize;
            if (returnedPrize !== undefined) {
                if (Math.abs(returnedPrize - expectedPrize) < 0.01) {
                    pass(`Prize amount = ${returnedPrize} (expected ${expectedPrize})`);
                } else {
                    fail(`Prize amount mismatch`, { got: returnedPrize, expected: expectedPrize });
                }
            } else {
                fail('advance-bracket response missing prize field', r.data);
            }

            // is_non_cash_prize should be false
            if (r.data.is_non_cash_prize === false) pass('is_non_cash_prize = false');
            else fail('is_non_cash_prize should be false', r.data.is_non_cash_prize);
        }

        // ── 14. Verify champion wallet ────────────────────────────────────────
        section('14. Verify champion wallet received prize');
        await sleep(600);
        const wAfter = await api('GET', `/wallet/${champion.userId}/balance`, null, champion.token);
        const balAfter = wAfter.data?.balance;

        if (balBefore !== null && balAfter !== undefined) {
            const increase = balAfter - balBefore;
            const expectedIncrease = ENTRY_FEE * 8 * (1 - PLATFORM_FEE_PCT / 100);
            if (Math.abs(increase - expectedIncrease) < 0.01) {
                pass(`Champion wallet: +${increase.toFixed(2)} tokens (before=${balBefore}, after=${balAfter})`);
            } else {
                fail(`Champion wallet increase mismatch`, {
                    before: balBefore,
                    after: balAfter,
                    actualIncrease: increase.toFixed(2),
                    expectedIncrease,
                });
            }
        } else {
            fail('Could not verify champion wallet', { balBefore, balAfter });
        }

        // Loser should NOT have received prize
        const wLoser = await api('GET', `/wallet/${runnerUp.userId}/balance`, null, runnerUp.token);
        const loserBal = wLoser.data?.balance;
        // Loser started with ENTRY_FEE*10, paid ENTRY_FEE to join = ENTRY_FEE*9
        const expectedLoserBal = ENTRY_FEE * 9;
        if (Math.abs(loserBal - expectedLoserBal) < 0.01) {
            pass(`Runner-up wallet correct (no extra prize): ${loserBal}`);
        } else {
            fail(`Runner-up wallet unexpected`, { got: loserBal, expected: expectedLoserBal });
        }
    }

    // ── 15. Verify eliminated players have no lingering active match ──────────
    section('15. Eliminated players — no lingering PENDING sub-match');
    const eliminated = players.filter(p => !finalPair.find(f => f.username === p.username));
    let stuckCount = 0;
    for (const p of eliminated) {
        const r = await api('GET', '/matchmaking/active-match', null, p.token);
        if (!r.data?.has_match) pass(`${p.username} (eliminated): no active match ✓`);
        else {
            fail(`${p.username} (eliminated): still has active match — STUCK`, r.data.match?.status);
            stuckCount++;
        }
    }

    // ── 16. Verify tournament status ─────────────────────────────────────────
    section('16. Tournament final state');
    const tFinal = await api('GET', `/tournaments/${tournamentId}`, null, adminToken);
    // Tournament status should be ONGOING still (admin must call /finish manually)
    // but bracket parent match should be COMPLETED
    const tStatus = tFinal.data?.status;
    console.log(`  Tournament status: ${tStatus}`);
    if (tStatus === 'ONGOING') pass('Tournament is ONGOING (admin must call /finish to close it)');
    else if (tStatus === 'FINISHED') pass('Tournament marked FINISHED');
    else fail('Unexpected tournament status', tStatus);

    // ── Summary ───────────────────────────────────────────────────────────────
    console.log('\n╔══════════════════════════════════════════════════════════╗');
    console.log('║   SUMMARY                                                ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log(`  ✅ PASS : ${passCount}`);
    console.log(`  ❌ FAIL : ${failCount}`);
    if (failCount > 0) {
        console.log('\n  Failed checks:');
        for (const f of failLog) console.log(`    • ${f}`);
    }
    console.log('');
    if (failCount === 0) {
        console.log('  🏆  8-team tournament flow is working correctly!');
    } else {
        console.log(`  ⚠️   ${failCount} issue(s) found — see FAIL lines above.`);
    }
    console.log('');
}

run().catch(err => {
    console.error('\n💥 Unexpected error:', err.stack || err.message);
    process.exit(1);
});
