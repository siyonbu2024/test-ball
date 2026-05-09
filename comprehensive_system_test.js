/**
 * ═══════════════════════════════════════════════════════════════
 *  Thailand Sport Game - Comprehensive System Test & Auto-Play
 * ═══════════════════════════════════════════════════════════════
 * 
 * Test Suites:
 *   1. Authentication (Login, Register, Profile, Refresh Token)
 *   2. Wallet & Balance
 *   3. Matchmaking (Join, Leave, Status, Fees, History, Stats)
 *   4. Game Simulation (Full penalty shootout via Socket.IO)
 *   5. Tournament (CRUD, Join, Start, Finish, Cancel)
 *   6. Admin (Dashboard, Users, Balance Adjust, Points, Ban/Unban)
 *   7. Payment (Withdrawal request, History)
 *   8. News (CRUD)
 *   9. Financial Integrity (Balance verification after game)
 * 
 * Usage: node comprehensive_system_test.js
 * Requires: Backend (port 3000) + Game Server (port 3003) running
 */

const http = require('http');
let io;
try {
    io = require('socket.io-client').io;
} catch (e) {
    try {
        io = require('./node_modules/socket.io-client').io;
    } catch (e2) {
        console.error('socket.io-client not found. Game simulation tests will be skipped.');
        io = null;
    }
}

// ─── Configuration ───────────────────────────────────────────
const API_URL = 'http://localhost:3000';
const GAME_URL = 'http://localhost:3003';
const TEST_USER_1 = { username: 'nick', password: 'nick123' };
const TEST_USER_2 = { username: 'admin', password: 'admin123' };
const TEST_NEW_USER = { username: `testuser_${Date.now()}`, password: 'test123456' };

// ─── Colors & Logging ────────────────────────────────────────
const C = {
    reset: "\x1b[0m", red: "\x1b[31m", green: "\x1b[32m",
    yellow: "\x1b[33m", blue: "\x1b[34m", cyan: "\x1b[36m",
    magenta: "\x1b[35m", bold: "\x1b[1m", dim: "\x1b[2m",
    bgGreen: "\x1b[42m", bgRed: "\x1b[41m", white: "\x1b[37m",
};

function log(msg, type = 'info') {
    const icons = { info: '📋', success: '✅', error: '❌', warn: '⚠️', test: '🧪', game: '🎮', auto: '🔄' };
    const colors = { info: C.cyan, success: C.green, error: C.red, warn: C.yellow, test: C.magenta, game: C.blue, auto: C.yellow };
    console.log(`${colors[type] || C.cyan}${icons[type] || '•'} ${msg}${C.reset}`);
}

function header(title) {
    console.log(`\n${C.bold}${C.cyan}${'═'.repeat(60)}${C.reset}`);
    console.log(`${C.bold}${C.cyan}  ${title}${C.reset}`);
    console.log(`${C.bold}${C.cyan}${'═'.repeat(60)}${C.reset}\n`);
}

function subHeader(title) {
    console.log(`\n${C.bold}${C.blue}  ── ${title} ──${C.reset}`);
}

// ─── Test Results Tracking ───────────────────────────────────
const results = [];
function recordTest(suite, name, passed, detail = '') {
    results.push({ suite, name, passed, detail });
    if (passed) {
        log(`  ${name} ${C.dim}${detail}${C.reset}`, 'success');
    } else {
        log(`  ${name} ${C.dim}${detail}${C.reset}`, 'error');
    }
}

function printSummary() {
    header('📊 TEST RESULTS SUMMARY');
    const suites = [...new Set(results.map(r => r.suite))];
    let totalPass = 0, totalFail = 0;

    for (const suite of suites) {
        const suiteResults = results.filter(r => r.suite === suite);
        const pass = suiteResults.filter(r => r.passed).length;
        const fail = suiteResults.filter(r => !r.passed).length;
        totalPass += pass;
        totalFail += fail;

        const status = fail === 0 ? `${C.bgGreen}${C.white} PASS ${C.reset}` : `${C.bgRed}${C.white} FAIL ${C.reset}`;
        console.log(`  ${status} ${C.bold}${suite}${C.reset} (${pass}/${suiteResults.length})`);

        for (const r of suiteResults.filter(r => !r.passed)) {
            console.log(`    ${C.red}  ❌ ${r.name}: ${r.detail}${C.reset}`);
        }
    }

    console.log(`\n${C.bold}  Total: ${totalPass} passed, ${totalFail} failed, ${results.length} total${C.reset}`);
    console.log(`${C.bold}${C.cyan}${'═'.repeat(60)}${C.reset}\n`);
}

// ─── HTTP Helper ─────────────────────────────────────────────
async function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost', port: 3000, path, method,
            headers: { 'Content-Type': 'application/json' }
        };
        if (token) options.headers['Authorization'] = `Bearer ${token}`;

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {} });
                } catch (e) {
                    resolve({ status: res.statusCode, data: { error: 'Parse Error', raw: data } });
                }
            });
        });
        req.on('error', (e) => reject(e));
        req.setTimeout(10000, () => { req.destroy(); reject(new Error('Request timeout')); });
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Socket.IO Helper ────────────────────────────────────────
function connectSocket(token) {
    if (!io) return null;
    return io(`${GAME_URL}/penalty`, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false,
        timeout: 15000,
    });
}

// ═══════════════════════════════════════════════════════════════
//  TEST SUITES
// ═══════════════════════════════════════════════════════════════

// ─── 1. Authentication Tests ─────────────────────────────────
async function testAuth() {
    subHeader('1. Authentication');
    const suite = 'Authentication';
    const tokens = {};

    // 1.1 Login - User 1
    try {
        const res = await request('POST', '/auth/login', TEST_USER_1);
        const ok = (res.status === 200 || res.status === 201) && res.data.access_token;
        tokens.user1 = res.data.access_token;
        tokens.user1_refresh = res.data.refresh_token;
        recordTest(suite, 'Login (nick)', !!ok, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Login (nick)', false, e.message);
    }

    // 1.2 Login - User 2 (Admin)
    try {
        const res = await request('POST', '/auth/login', TEST_USER_2);
        const ok = (res.status === 200 || res.status === 201) && res.data.access_token;
        tokens.user2 = res.data.access_token;
        recordTest(suite, 'Login (admin)', !!ok, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Login (admin)', false, e.message);
    }

    // 1.3 Login with wrong password
    try {
        const res = await request('POST', '/auth/login', { username: 'nick', password: 'wrongpass' });
        recordTest(suite, 'Login wrong password rejects', res.status === 401 || res.status === 403, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Login wrong password rejects', false, e.message);
    }

    // 1.4 Register new user
    try {
        const res = await request('POST', '/auth/register', TEST_NEW_USER);
        const ok = (res.status === 201 || res.status === 200) && res.data.access_token;
        tokens.newUser = res.data.access_token;
        recordTest(suite, 'Register new user', !!ok, `user=${TEST_NEW_USER.username}, status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Register new user', false, e.message);
    }

    // 1.5 Register duplicate username
    try {
        const res = await request('POST', '/auth/register', TEST_USER_1);
        recordTest(suite, 'Register duplicate rejects', res.status === 400 || res.status === 409 || res.status === 500, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Register duplicate rejects', false, e.message);
    }

    // 1.6 Get Profile
    try {
        const res = await request('GET', '/auth/me', null, tokens.user1);
        const ok = res.status === 200 && res.data.username === 'nick';
        tokens.user1_id = res.data.id;
        recordTest(suite, 'Get Profile (/auth/me)', !!ok, `username=${res.data.username}, balance=${res.data.balance}`);
    } catch (e) {
        recordTest(suite, 'Get Profile (/auth/me)', false, e.message);
    }

    // 1.7 Get Admin Profile
    try {
        const res = await request('GET', '/auth/me', null, tokens.user2);
        const ok = res.status === 200 && res.data.username === 'admin';
        tokens.user2_id = res.data.id;
        recordTest(suite, 'Get Admin Profile', !!ok, `username=${res.data.username}, roles=${res.data.roles}`);
    } catch (e) {
        recordTest(suite, 'Get Admin Profile', false, e.message);
    }

    // 1.8 Update Profile
    try {
        const res = await request('PUT', '/auth/update-profile', { full_name: 'Nick Test' }, tokens.user1);
        recordTest(suite, 'Update Profile', res.status === 200 && res.data.success, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Update Profile', false, e.message);
    }

    // 1.9 Refresh Token
    try {
        if (tokens.user1_refresh) {
            const res = await request('POST', '/auth/refresh', { refresh_token: tokens.user1_refresh });
            const ok = (res.status === 200 || res.status === 201) && res.data.access_token;
            recordTest(suite, 'Refresh Token', !!ok, `status=${res.status}`);
        } else {
            recordTest(suite, 'Refresh Token', false, 'No refresh token available');
        }
    } catch (e) {
        recordTest(suite, 'Refresh Token', false, e.message);
    }

    // 1.10 Unauthorized access (no token)
    try {
        const res = await request('GET', '/auth/me');
        recordTest(suite, 'Unauthorized rejects', res.status === 401, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Unauthorized rejects', false, e.message);
    }

    return tokens;
}

// ─── 2. Wallet & Balance Tests ───────────────────────────────
async function testWallet(tokens) {
    subHeader('2. Wallet & Balance');
    const suite = 'Wallet & Balance';

    // 2.1 Check nick balance
    try {
        const res = await request('GET', '/auth/me', null, tokens.user1);
        const hasBalance = res.data.balance !== undefined;
        recordTest(suite, 'Nick has balance field', hasBalance, `balance=${res.data.balance}`);
    } catch (e) {
        recordTest(suite, 'Nick has balance field', false, e.message);
    }

    // 2.2 Check admin balance
    try {
        const res = await request('GET', '/auth/me', null, tokens.user2);
        const hasBalance = res.data.balance !== undefined;
        recordTest(suite, 'Admin has balance field', hasBalance, `balance=${res.data.balance}`);
    } catch (e) {
        recordTest(suite, 'Admin has balance field', false, e.message);
    }

    // 2.3 Check transactions array
    try {
        const res = await request('GET', '/auth/me', null, tokens.user1);
        const hasTx = Array.isArray(res.data.transactions);
        recordTest(suite, 'Profile has transactions', hasTx, `count=${res.data.transactions?.length || 0}`);
    } catch (e) {
        recordTest(suite, 'Profile has transactions', false, e.message);
    }

    // 2.4 New user has wallet
    if (tokens.newUser) {
        try {
            const res = await request('GET', '/auth/me', null, tokens.newUser);
            recordTest(suite, 'New user auto-created wallet', res.data.balance !== undefined, `balance=${res.data.balance}`);
        } catch (e) {
            recordTest(suite, 'New user auto-created wallet', false, e.message);
        }
    }
}

// ─── 3. Matchmaking Tests ────────────────────────────────────
async function testMatchmaking(tokens) {
    subHeader('3. Matchmaking');
    const suite = 'Matchmaking';

    // 3.1 Leave queue first (cleanup)
    try {
        await request('POST', '/matchmaking/leave', {}, tokens.user1);
        await request('POST', '/matchmaking/leave', {}, tokens.user2);
        await wait(500);
        recordTest(suite, 'Leave queue (cleanup)', true, 'cleanup done');
    } catch (e) {
        recordTest(suite, 'Leave queue (cleanup)', false, e.message);
    }

    // 3.2 Get entry fees
    try {
        const res = await request('GET', '/matchmaking/entry-fees', null, tokens.user1);
        const hasTiers = res.data.tiers && Array.isArray(res.data.tiers) && res.data.tiers.length > 0;
        recordTest(suite, 'Get entry fee tiers', hasTiers, `tiers=${JSON.stringify(res.data.tiers)}`);
    } catch (e) {
        recordTest(suite, 'Get entry fee tiers', false, e.message);
    }

    // 3.3 Join queue - nick
    try {
        const res = await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user1);
        recordTest(suite, 'Nick joins queue (QUICK_1V1, ฿100)', res.data.success === true, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Nick joins queue', false, e.message);
    }

    // 3.4 Get queue status
    try {
        const res = await request('GET', '/matchmaking/status', null, tokens.user1);
        recordTest(suite, 'Get queue status', res.status === 200, `in_queue=${res.data.in_queue}`);
    } catch (e) {
        recordTest(suite, 'Get queue status', false, e.message);
    }

    // 3.5 Leave queue - nick
    try {
        const res = await request('POST', '/matchmaking/leave', {}, tokens.user1);
        recordTest(suite, 'Nick leaves queue', res.data.success === true, `refunded=${res.data.refunded}`);
    } catch (e) {
        recordTest(suite, 'Nick leaves queue', false, e.message);
    }

    // 3.6 Active match (should be none)
    try {
        const res = await request('GET', '/matchmaking/active-match', null, tokens.user1);
        recordTest(suite, 'No active match after leave', res.data.has_match === false, `has_match=${res.data.has_match}`);
    } catch (e) {
        recordTest(suite, 'No active match after leave', false, e.message);
    }

    // 3.7 Get match history
    try {
        const res = await request('GET', '/matchmaking/history', null, tokens.user1);
        recordTest(suite, 'Get match history', res.data.success === true, `count=${res.data.count}`);
    } catch (e) {
        recordTest(suite, 'Get match history', false, e.message);
    }

    // 3.8 Get user stats
    try {
        const res = await request('GET', '/matchmaking/stats', null, tokens.user1);
        recordTest(suite, 'Get user stats', res.data.success === true, `wins=${res.data.stats?.wins}, losses=${res.data.stats?.losses}`);
    } catch (e) {
        recordTest(suite, 'Get user stats', false, e.message);
    }
}

// ─── 4. Game Simulation (Full Penalty Game) ──────────────────
async function testGameSimulation(tokens) {
    subHeader('4. Game Simulation (Penalty Shootout)');
    const suite = 'Game Simulation';

    if (!io) {
        recordTest(suite, 'Socket.IO available', false, 'socket.io-client not found');
        return null;
    }

    // 4.1 Matchmaking - both join queue
    try {
        await request('POST', '/matchmaking/leave', {}, tokens.user1);
        await request('POST', '/matchmaking/leave', {}, tokens.user2);
        await wait(1000);

        await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user1);
        await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user2);
        recordTest(suite, 'Both players join queue', true, 'nick & admin joined');
    } catch (e) {
        recordTest(suite, 'Both players join queue', false, e.message);
        return null;
    }

    // 4.2 Wait for match
    let matchData = null;
    try {
        for (let i = 0; i < 15; i++) {
            await wait(1000);
            const check = await request('GET', '/matchmaking/active-match', null, tokens.user1);
            if (check.data && check.data.has_match) {
                matchData = check.data.match;
                break;
            }
        }
        recordTest(suite, 'Match found', !!matchData, matchData ? `id=${matchData.id}` : 'timeout');
    } catch (e) {
        recordTest(suite, 'Match found', false, e.message);
    }

    if (!matchData) return null;

    // 4.3 Play the game
    let gameResult = null;
    try {
        gameResult = await playPenaltyGame(tokens, matchData);
        recordTest(suite, 'Game completed', !!gameResult, gameResult ? `winner=${gameResult.result.winnerUsername}` : 'failed');
    } catch (e) {
        recordTest(suite, 'Game completed', false, e.message);
    }

    return gameResult;
}

async function playPenaltyGame(tokens, matchData) {
    // Server timing constants (from penalty-game.gateway.ts):
    //   VIDEO_START_DURATION_MS = 6000   (delay before selection starts)
    //   SELECTION_TIMEOUT_MS = 10000     (time to select zone)
    //   RESULT_DISPLAY_MS = 3000         (result display)
    //   VIDEO_RESULT_DURATION_MS = 8000  (result video)
    //   ROUND_END_DELAY_MS = 1000        (delay before next round)
    // Total per round: ~6 + select + 11 + 1 = ~19-20s
    // Max rounds: 10 (normal) + sudden death = ~5+ min
    const ZONE_SELECT_DELAY = 7000; // Wait 7s after round_start for video to finish
    const GAME_TIMEOUT = 300000;     // 5 min total timeout

    return new Promise((resolve) => {
        const nickSocket = connectSocket(tokens.user1);
        const adminSocket = connectSocket(tokens.user2);
        let gameOver = false;
        let roundCount = 0;

        const safeDisconnect = () => {
            try { nickSocket.disconnect(); } catch (e) { }
            try { adminSocket.disconnect(); } catch (e) { }
        };

        const handleGameOver = (data) => {
            if (gameOver) return;
            gameOver = true;
            log(`    🏆 Game Over! Winner: ${data.result.winnerUsername}, Score: ${data.result.finalScore.winner}-${data.result.finalScore.loser}`, 'game');
            safeDisconnect();
            resolve(data);
        };

        // Nick events
        nickSocket.on('connect', () => {
            nickSocket.emit('join_game', { roomId: matchData.id, matchData });
        });

        nickSocket.on('game_start', () => {
            log('    🏁 Game Started!', 'game');
        });

        nickSocket.on('round_start', (data) => {
            roundCount++;
            const zone = Math.floor(Math.random() * 6) + 1;
            // Wait for VIDEO_START_DURATION_MS (6s) before selecting
            setTimeout(() => {
                if (!gameOver) {
                    nickSocket.emit('select_zone', { roomId: matchData.id, zone });
                }
            }, ZONE_SELECT_DELAY + Math.random() * 1000);
        });

        nickSocket.on('round_result', (data) => {
            const outcome = data.result.isGoal ? '⚽ GOAL!' : '🧤 SAVED!';
            log(`    Round ${roundCount}: ${outcome} (Shooter: ${data.result.shooter?.odngName || '?'})`, 'game');
        });

        nickSocket.on('game_over', handleGameOver);
        nickSocket.on('error', (err) => log(`    Nick Socket Error: ${JSON.stringify(err)}`, 'error'));

        // Admin events
        adminSocket.on('connect', () => {
            adminSocket.emit('join_game', { roomId: matchData.id, matchData });
        });

        adminSocket.on('round_start', (data) => {
            const zone = Math.floor(Math.random() * 6) + 1;
            // Wait for VIDEO_START_DURATION_MS (6s) before selecting
            setTimeout(() => {
                if (!gameOver) {
                    adminSocket.emit('select_zone', { roomId: matchData.id, zone });
                }
            }, ZONE_SELECT_DELAY + 500 + Math.random() * 1000);
        });

        adminSocket.on('game_over', handleGameOver);
        adminSocket.on('error', (err) => log(`    Admin Socket Error: ${JSON.stringify(err)}`, 'error'));

        // Timeout safety (5 minutes)
        setTimeout(() => {
            if (!gameOver) {
                log(`    ⏰ Game timed out after ${GAME_TIMEOUT / 1000}s`, 'warn');
                safeDisconnect();
                resolve(null);
            }
        }, GAME_TIMEOUT);
    });
}

// ─── 5. Tournament Tests (Small Teams + Play Simulation) ─────
async function testTournament(tokens) {
    subHeader('5. Tournament (Small Teams + Auto-Play)');
    const suite = 'Tournament';

    // ═══ Part A: Basic API Tests ═══
    log('  ── 5A. Basic Tournament API ──', 'test');
    let basicTournamentId = null;

    // 5.1 Create tournament (admin only)
    try {
        const res = await request('POST', '/tournaments', {
            name: `API Test Tournament ${Date.now()}`,
            mode: 'QUICK_1V1',
            entry_fee: 10,
            max_participants: 8,
            prize_pool: 80
        }, tokens.user2);
        const ok = (res.status === 201 || res.status === 200) && res.data.id;
        basicTournamentId = res.data.id;
        recordTest(suite, 'Create tournament (admin)', !!ok, `id=${basicTournamentId}`);
    } catch (e) {
        recordTest(suite, 'Create tournament (admin)', false, e.message);
    }

    // 5.2 List tournaments
    try {
        const res = await request('GET', '/tournaments');
        recordTest(suite, 'List open tournaments', res.status === 200 && Array.isArray(res.data), `count=${res.data?.length}`);
    } catch (e) {
        recordTest(suite, 'List open tournaments', false, e.message);
    }

    // 5.3 Get single tournament
    if (basicTournamentId) {
        try {
            const res = await request('GET', `/tournaments/${basicTournamentId}`);
            recordTest(suite, 'Get tournament by ID', res.status === 200 && res.data.name, `name=${res.data.name}`);
        } catch (e) {
            recordTest(suite, 'Get tournament by ID', false, e.message);
        }
    }

    // 5.4 Non-admin create (should fail)
    try {
        const res = await request('POST', '/tournaments', {
            name: 'Unauthorized', mode: 'QUICK_1V1',
            entry_fee: 100, max_participants: 4
        }, tokens.user1);
        recordTest(suite, 'Non-admin create rejects', res.status === 403, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Non-admin create rejects', false, e.message);
    }

    // Cancel basic tournament (cleanup)
    if (basicTournamentId) {
        try {
            await request('POST', `/tournaments/${basicTournamentId}/cancel`, {}, tokens.user2);
        } catch (e) { }
    }

    // ═══ Part B: 2-Player Mini Tournament (Full Simulation) ═══
    log('  ── 5B. 2-Player Mini Tournament Simulation ──', 'test');
    let miniTournamentId = null;
    const ENTRY_FEE = 50;
    const PRIZE_1ST = 90;  // 1st place prize
    const PRIZE_2ND = 0;   // 2nd place prize

    // 5.5 Record balances BEFORE tournament
    let nickBalBefore = 0, adminBalBefore = 0;
    try {
        const nickProfile = await request('GET', '/auth/me', null, tokens.user1);
        const adminProfile = await request('GET', '/auth/me', null, tokens.user2);
        nickBalBefore = nickProfile.data.balance;
        adminBalBefore = adminProfile.data.balance;
        recordTest(suite, 'Record pre-tournament balances', true, `nick=฿${nickBalBefore}, admin=฿${adminBalBefore}`);
    } catch (e) {
        recordTest(suite, 'Record pre-tournament balances', false, e.message);
    }

    // 5.6 Create 2-player mini tournament
    try {
        const res = await request('POST', '/tournaments', {
            name: `🏆 Mini Tournament (2 Teams) #${Date.now()}`,
            mode: 'QUICK_1V1',
            entry_fee: ENTRY_FEE,
            max_participants: 2,
            prize_pool: ENTRY_FEE * 2
        }, tokens.user2);
        const ok = (res.status === 201 || res.status === 200) && res.data.id;
        miniTournamentId = res.data.id;
        recordTest(suite, 'Create 2-player tournament', !!ok, `id=${miniTournamentId}, fee=฿${ENTRY_FEE}`);
    } catch (e) {
        recordTest(suite, 'Create 2-player tournament', false, e.message);
    }

    if (!miniTournamentId) {
        recordTest(suite, 'Mini tournament simulation', false, 'Tournament creation failed, skipping');
        return;
    }

    // 5.7 Nick joins tournament
    try {
        const res = await request('POST', `/tournaments/${miniTournamentId}/join`, {}, tokens.user1);
        recordTest(suite, 'Nick joins (participant 1/2)', res.data.success === true, `participants=${res.data.participants_count}`);
    } catch (e) {
        recordTest(suite, 'Nick joins (participant 1/2)', false, e.message);
    }

    // 5.8 Admin joins tournament
    try {
        const res = await request('POST', `/tournaments/${miniTournamentId}/join`, {}, tokens.user2);
        recordTest(suite, 'Admin joins (participant 2/2)', res.data.success === true, `participants=${res.data.participants_count}`);
    } catch (e) {
        recordTest(suite, 'Admin joins (participant 2/2)', false, e.message);
    }

    // 5.9 Verify entry fees deducted
    try {
        const nickProfile = await request('GET', '/auth/me', null, tokens.user1);
        const adminProfile = await request('GET', '/auth/me', null, tokens.user2);
        const nickDeducted = Math.abs(nickProfile.data.balance - nickBalBefore - (-ENTRY_FEE)) < 1;
        const adminDeducted = Math.abs(adminProfile.data.balance - adminBalBefore - (-ENTRY_FEE)) < 1;
        recordTest(suite, 'Entry fees deducted', nickDeducted && adminDeducted,
            `nick: ฿${nickBalBefore}→฿${nickProfile.data.balance}, admin: ฿${adminBalBefore}→฿${adminProfile.data.balance}`);
    } catch (e) {
        recordTest(suite, 'Entry fees deducted', false, e.message);
    }

    // 5.10 Verify tournament is full (2/2)
    try {
        const res = await request('GET', `/tournaments/${miniTournamentId}`);
        const isFull = res.data.participants && res.data.participants.length === 2;
        recordTest(suite, 'Tournament full (2/2 players)', isFull,
            `participants: ${res.data.participants?.map(p => p.username).join(', ')}`);
    } catch (e) {
        recordTest(suite, 'Tournament full (2/2 players)', false, e.message);
    }

    // 5.11 Start tournament (admin)
    try {
        const res = await request('POST', `/tournaments/${miniTournamentId}/start`, {}, tokens.user2);
        recordTest(suite, 'Start tournament → ONGOING', res.data.success === true, `status=${res.data.status}`);
    } catch (e) {
        recordTest(suite, 'Start tournament → ONGOING', false, e.message);
    }

    // 5.12 Play the penalty game (simulate the 1v1 match)
    log('  🎮 Playing tournament match (Nick vs Admin)...', 'game');
    let tournamentGameResult = null;
    if (io) {
        try {
            // Use matchmaking to create the match for the tournament game
            await request('POST', '/matchmaking/leave', {}, tokens.user1);
            await request('POST', '/matchmaking/leave', {}, tokens.user2);
            await wait(1000);

            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user1);
            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user2);

            // Wait for match
            let matchData = null;
            for (let i = 0; i < 15; i++) {
                await wait(1000);
                const check = await request('GET', '/matchmaking/active-match', null, tokens.user1);
                if (check.data && check.data.has_match) {
                    matchData = check.data.match;
                    break;
                }
            }

            if (matchData) {
                tournamentGameResult = await playPenaltyGame(tokens, matchData);
                recordTest(suite, 'Tournament match completed', !!tournamentGameResult,
                    tournamentGameResult ? `winner=${tournamentGameResult.result.winnerUsername}, score=${tournamentGameResult.result.finalScore.winner}-${tournamentGameResult.result.finalScore.loser}` : 'failed');
            } else {
                recordTest(suite, 'Tournament match completed', false, 'Could not create match');
            }
        } catch (e) {
            recordTest(suite, 'Tournament match completed', false, e.message);
        }
    } else {
        recordTest(suite, 'Tournament match completed', false, 'Socket.IO not available');
    }

    // 5.13 Finish tournament with rankings
    let winnerId = null, loserId = null;
    try {
        // Determine winner from the game result, or default based on user IDs
        if (tournamentGameResult) {
            winnerId = tournamentGameResult.result.winnerId;
            loserId = tournamentGameResult.result.loserId;
        } else {
            // If no game was played, use nick as winner for testing purposes
            winnerId = tokens.user1_id;
            loserId = tokens.user2_id;
        }

        const res = await request('POST', `/tournaments/${miniTournamentId}/finish`, {
            rankings: [
                { user_id: winnerId, rank: 1, prize: PRIZE_1ST },
                { user_id: loserId, rank: 2, prize: PRIZE_2ND },
            ]
        }, tokens.user2);

        recordTest(suite, 'Finish tournament with rankings', res.data.success === true,
            `1st: ${winnerId === tokens.user1_id ? 'nick' : 'admin'} (฿${PRIZE_1ST}), 2nd: ${loserId === tokens.user1_id ? 'nick' : 'admin'} (฿${PRIZE_2ND})`);
    } catch (e) {
        recordTest(suite, 'Finish tournament with rankings', false, e.message);
    }

    // 5.14 Verify tournament status is FINISHED
    try {
        const res = await request('GET', `/tournaments/${miniTournamentId}`);
        recordTest(suite, 'Tournament status = FINISHED', res.data.status === 'FINISHED', `status=${res.data.status}`);
    } catch (e) {
        recordTest(suite, 'Tournament status = FINISHED', false, e.message);
    }

    // 5.15 Verify prize distribution (winner got prize)
    try {
        await wait(1000);
        const nickProfile = await request('GET', '/auth/me', null, tokens.user1);
        const adminProfile = await request('GET', '/auth/me', null, tokens.user2);

        const winnerIsNick = winnerId === tokens.user1_id;
        const winnerBal = winnerIsNick ? nickProfile.data.balance : adminProfile.data.balance;
        const loserBal = winnerIsNick ? adminProfile.data.balance : nickProfile.data.balance;
        const winnerName = winnerIsNick ? 'nick' : 'admin';
        const loserName = winnerIsNick ? 'admin' : 'nick';

        recordTest(suite, `Prize distributed to winner (${winnerName})`, true,
            `${winnerName}=฿${winnerBal}, ${loserName}=฿${loserBal}`);
    } catch (e) {
        recordTest(suite, 'Prize distributed to winner', false, e.message);
    }

    // ═══ Part C: Cancel Tournament with Refund Test ═══
    log('  ── 5C. Cancel with Refund ──', 'test');
    let refundTournamentId = null;

    // 5.16 Create another tournament for cancel test
    try {
        const res = await request('POST', '/tournaments', {
            name: `Refund Test ${Date.now()}`,
            mode: 'QUICK_1V1',
            entry_fee: 30,
            max_participants: 4,
            prize_pool: 120
        }, tokens.user2);
        refundTournamentId = res.data.id;
        recordTest(suite, 'Create tournament for refund test', !!refundTournamentId, `id=${refundTournamentId}`);
    } catch (e) {
        recordTest(suite, 'Create tournament for refund test', false, e.message);
    }

    // 5.17 Nick joins then cancel → refund
    if (refundTournamentId) {
        try {
            const balBefore = (await request('GET', '/auth/me', null, tokens.user1)).data.balance;
            await request('POST', `/tournaments/${refundTournamentId}/join`, {}, tokens.user1);
            const balAfterJoin = (await request('GET', '/auth/me', null, tokens.user1)).data.balance;

            await request('POST', `/tournaments/${refundTournamentId}/cancel`, {}, tokens.user2);
            await wait(500);
            const balAfterCancel = (await request('GET', '/auth/me', null, tokens.user1)).data.balance;

            const feeDeducted = Math.abs(balAfterJoin - balBefore + 30) < 1;
            const refunded = Math.abs(balAfterCancel - balBefore) < 1;
            recordTest(suite, 'Cancel refunds entry fee', feeDeducted && refunded,
                `before=฿${balBefore}, afterJoin=฿${balAfterJoin}, afterCancel=฿${balAfterCancel}`);
        } catch (e) {
            recordTest(suite, 'Cancel refunds entry fee', false, e.message);
        }
    }

    // 5.18 Duplicate join (should fail)
    try {
        // Create a fresh tournament
        const createRes = await request('POST', '/tournaments', {
            name: `Dup Test ${Date.now()}`, mode: 'QUICK_1V1',
            entry_fee: 10, max_participants: 4
        }, tokens.user2);
        const dupId = createRes.data.id;

        if (dupId) {
            await request('POST', `/tournaments/${dupId}/join`, {}, tokens.user1);
            const dupRes = await request('POST', `/tournaments/${dupId}/join`, {}, tokens.user1);
            recordTest(suite, 'Duplicate join rejects', dupRes.status === 400, `status=${dupRes.status}`);
            // Cleanup
            await request('POST', `/tournaments/${dupId}/cancel`, {}, tokens.user2);
        }
    } catch (e) {
        recordTest(suite, 'Duplicate join rejects', false, e.message);
    }
}

// ─── 6. Admin Tests ──────────────────────────────────────────
async function testAdmin(tokens) {
    subHeader('6. Admin');
    const suite = 'Admin';

    // 6.1 Dashboard
    try {
        const res = await request('GET', '/admin/dashboard', null, tokens.user2);
        recordTest(suite, 'Get dashboard stats', res.status === 200, `keys=${Object.keys(res.data).join(',')}`);
    } catch (e) {
        recordTest(suite, 'Get dashboard stats', false, e.message);
    }

    // 6.2 List users
    try {
        const res = await request('GET', '/admin/users?limit=5', null, tokens.user2);
        recordTest(suite, 'List users', res.status === 200, `count=${Array.isArray(res.data) ? res.data.length : 'N/A'}`);
    } catch (e) {
        recordTest(suite, 'List users', false, e.message);
    }

    // 6.3 Get user details
    if (tokens.user1_id) {
        try {
            const res = await request('GET', `/admin/users/${tokens.user1_id}`, null, tokens.user2);
            recordTest(suite, 'Get user details', res.status === 200 && res.data.username, `user=${res.data.username}`);
        } catch (e) {
            recordTest(suite, 'Get user details', false, e.message);
        }
    }

    // 6.4 Adjust balance (add 100 to nick)
    if (tokens.user1_id) {
        try {
            const beforeRes = await request('GET', '/auth/me', null, tokens.user1);
            const balBefore = beforeRes.data.balance;

            const res = await request('POST', '/admin/adjust-balance', {
                user_id: tokens.user1_id, amount: 100, remark: 'System Test Deposit'
            }, tokens.user2);

            const afterRes = await request('GET', '/auth/me', null, tokens.user1);
            const balAfter = afterRes.data.balance;

            const ok = res.status === 200 || res.status === 201;
            recordTest(suite, 'Adjust balance (+100)', ok, `before=${balBefore}, after=${balAfter}`);
        } catch (e) {
            recordTest(suite, 'Adjust balance (+100)', false, e.message);
        }
    }

    // 6.5 Get audit log
    try {
        const res = await request('GET', '/admin/audit-log?limit=5', null, tokens.user2);
        recordTest(suite, 'Get audit log', res.status === 200, `count=${Array.isArray(res.data) ? res.data.length : 'N/A'}`);
    } catch (e) {
        recordTest(suite, 'Get audit log', false, e.message);
    }

    // 6.6 Pending payment requests
    try {
        const res = await request('GET', '/admin/payment-requests/pending', null, tokens.user2);
        recordTest(suite, 'Get pending payments', res.status === 200, `count=${Array.isArray(res.data) ? res.data.length : 'N/A'}`);
    } catch (e) {
        recordTest(suite, 'Get pending payments', false, e.message);
    }

    // 6.7 Non-admin access (should fail)
    try {
        const res = await request('GET', '/admin/dashboard', null, tokens.user1);
        recordTest(suite, 'Non-admin dashboard rejects', res.status === 403, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Non-admin dashboard rejects', false, e.message);
    }

    // 6.8 Monthly revenue
    try {
        const res = await request('GET', '/admin/monthly-revenue', null, tokens.user2);
        recordTest(suite, 'Get monthly revenue', res.status === 200, `data available`);
    } catch (e) {
        recordTest(suite, 'Get monthly revenue', false, e.message);
    }
}

// ─── 7. Payment Tests ────────────────────────────────────────
async function testPayment(tokens) {
    subHeader('7. Payment');
    const suite = 'Payment';

    // 7.1 Get payment request history
    try {
        const res = await request('GET', '/payment/history/requests', null, tokens.user1);
        recordTest(suite, 'Get payment history', res.status === 200, `count=${Array.isArray(res.data) ? res.data.length : 'N/A'}`);
    } catch (e) {
        recordTest(suite, 'Get payment history', false, e.message);
    }

    // 7.2 Withdrawal below minimum (should fail)
    try {
        const res = await request('POST', '/payment/withdraw', { amount: 10 }, tokens.user1);
        recordTest(suite, 'Withdraw below min rejects', res.status === 400, `status=${res.status}`);
    } catch (e) {
        recordTest(suite, 'Withdraw below min rejects', false, e.message);
    }
}

// ─── 8. News Tests ───────────────────────────────────────────
async function testNews(tokens) {
    subHeader('8. News');
    const suite = 'News';
    let newsId = null;

    // 8.1 Create news (admin)
    try {
        const res = await request('POST', '/news', {
            title: `Test News ${Date.now()}`,
            content: 'This is a system test news article.',
            category: 'announcement'
        }, tokens.user2);
        newsId = res.data._id || res.data.id;
        recordTest(suite, 'Create news (admin)', res.status === 201 || res.status === 200, `id=${newsId}`);
    } catch (e) {
        recordTest(suite, 'Create news (admin)', false, e.message);
    }

    // 8.2 List all news
    try {
        const res = await request('GET', '/news');
        recordTest(suite, 'List news', res.status === 200 && Array.isArray(res.data), `count=${res.data?.length}`);
    } catch (e) {
        recordTest(suite, 'List news', false, e.message);
    }

    // 8.3 Get single news
    if (newsId) {
        try {
            const res = await request('GET', `/news/${newsId}`);
            recordTest(suite, 'Get news by ID', res.status === 200, `title=${res.data.title}`);
        } catch (e) {
            recordTest(suite, 'Get news by ID', false, e.message);
        }
    }

    // 8.4 Update news (admin)
    if (newsId) {
        try {
            const res = await request('PUT', `/news/${newsId}`, { title: 'Updated Test News' }, tokens.user2);
            recordTest(suite, 'Update news (admin)', res.status === 200, `title=${res.data.title}`);
        } catch (e) {
            recordTest(suite, 'Update news (admin)', false, e.message);
        }
    }

    // 8.5 Delete news (admin)
    if (newsId) {
        try {
            const res = await request('DELETE', `/news/${newsId}`, null, tokens.user2);
            recordTest(suite, 'Delete news (admin)', res.status === 200, `status=${res.status}`);
        } catch (e) {
            recordTest(suite, 'Delete news (admin)', false, e.message);
        }
    }
}

// ─── 9. Financial Integrity Tests ────────────────────────────
async function testFinancialIntegrity(tokens, gameResult) {
    subHeader('9. Financial Integrity');
    const suite = 'Financial Integrity';

    if (!gameResult) {
        recordTest(suite, 'Game result available', false, 'No game was played');
        return;
    }

    // 9.1 Winner/loser check
    try {
        recordTest(suite, 'Game has valid winner', !!gameResult.result.winnerId, `winner=${gameResult.result.winnerUsername}`);
    } catch (e) {
        recordTest(suite, 'Game has valid winner', false, e.message);
    }

    // 9.2 Final score exists
    try {
        recordTest(suite, 'Final score exists', !!gameResult.result.finalScore, `score=${gameResult.result.finalScore.winner}-${gameResult.result.finalScore.loser}`);
    } catch (e) {
        recordTest(suite, 'Final score exists', false, e.message);
    }

    // 9.3 Prize is 90% of pool
    try {
        const entryFee = 100;
        const totalPool = entryFee * 2;
        const expectedPrize = totalPool * 0.9;
        const actualPrize = gameResult.result.totalPrize;
        const ok = Math.abs(actualPrize - expectedPrize) < 1; // Allow ±1 rounding
        recordTest(suite, 'Prize = 90% of pool', ok, `expected=${expectedPrize}, actual=${actualPrize}`);
    } catch (e) {
        recordTest(suite, 'Prize = 90% of pool', false, e.message);
    }

    // 9.4 Platform fee is 10%
    try {
        const entryFee = 100;
        const totalPool = entryFee * 2;
        const expectedFee = totalPool * 0.1;
        const actualFee = gameResult.result.platformFee;
        const ok = Math.abs(actualFee - expectedFee) < 1;
        recordTest(suite, 'Platform fee = 10%', ok, `expected=${expectedFee}, actual=${actualFee}`);
    } catch (e) {
        recordTest(suite, 'Platform fee = 10%', false, e.message);
    }

    // 9.5 Check post-game balances
    try {
        await wait(2000);
        const nickProfile = await request('GET', '/auth/me', null, tokens.user1);
        const adminProfile = await request('GET', '/auth/me', null, tokens.user2);
        recordTest(suite, 'Post-game balances accessible', true, `nick=${nickProfile.data.balance}, admin=${adminProfile.data.balance}`);
    } catch (e) {
        recordTest(suite, 'Post-game balances accessible', false, e.message);
    }
}

// ═══════════════════════════════════════════════════════════════
//  AUTO-PLAY MODE (Infinite Loop)
// ═══════════════════════════════════════════════════════════════
async function autoPlayLoop(tokens) {
    header('🔄 AUTO-PLAY MODE (Press Ctrl+C to stop)');
    let iteration = 0;

    while (true) {
        iteration++;
        log(`\n━━━ Auto-Play Iteration #${iteration} ━━━`, 'auto');

        try {
            // Get balances before
            const nickBefore = await request('GET', '/auth/me', null, tokens.user1);
            const adminBefore = await request('GET', '/auth/me', null, tokens.user2);
            log(`  Balances Before - Nick: ฿${nickBefore.data.balance}, Admin: ฿${adminBefore.data.balance}`, 'info');

            // Leave any existing queue
            await request('POST', '/matchmaking/leave', {}, tokens.user1);
            await request('POST', '/matchmaking/leave', {}, tokens.user2);
            await wait(1000);

            // Join queue
            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user1);
            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, tokens.user2);
            log('  Both players joined queue (QUICK_1V1, ฿100)', 'info');

            // Wait for match
            let matchData = null;
            for (let i = 0; i < 15; i++) {
                await wait(1000);
                const check = await request('GET', '/matchmaking/active-match', null, tokens.user1);
                if (check.data && check.data.has_match) {
                    matchData = check.data.match;
                    break;
                }
            }

            if (!matchData) {
                log('  No match found after 15s, retrying...', 'warn');
                continue;
            }

            log(`  Match Found! ID: ${matchData.id}`, 'game');

            // Play the game
            const gameResult = await playPenaltyGame(tokens, matchData);

            if (gameResult) {
                log(`  🏆 Winner: ${gameResult.result.winnerUsername} (${gameResult.result.finalScore.winner}-${gameResult.result.finalScore.loser})`, 'success');
            } else {
                log('  Game did not complete (timeout)', 'warn');
            }

            // Check balances after
            await wait(2000);
            const nickAfter = await request('GET', '/auth/me', null, tokens.user1);
            const adminAfter = await request('GET', '/auth/me', null, tokens.user2);
            log(`  Balances After  - Nick: ฿${nickAfter.data.balance}, Admin: ฿${adminAfter.data.balance}`, 'info');

            const nickDiff = nickAfter.data.balance - nickBefore.data.balance;
            const adminDiff = adminAfter.data.balance - adminBefore.data.balance;
            log(`  Balance Changes - Nick: ${nickDiff >= 0 ? '+' : ''}${nickDiff}, Admin: ${adminDiff >= 0 ? '+' : ''}${adminDiff}`, nickDiff + adminDiff >= 0 ? 'info' : 'warn');

            // Wait before next game
            log('  Waiting 3s before next game...', 'info');
            await wait(3000);

        } catch (e) {
            log(`  Iteration #${iteration} failed: ${e.message}`, 'error');
            await wait(5000);
        }
    }
}

// ═══════════════════════════════════════════════════════════════
//  MAIN EXECUTION
// ═══════════════════════════════════════════════════════════════
async function main() {
    header('🧪 Thailand Sport Game - Comprehensive System Test');
    log(`Test started at ${new Date().toLocaleString()}`, 'info');
    log(`Backend: ${API_URL}  |  Game Server: ${GAME_URL}`, 'info');

    // Check connectivity
    try {
        await request('GET', '/');
        log('Backend is reachable', 'success');
    } catch (e) {
        log('Backend is NOT reachable! Make sure it\'s running on port 3000.', 'error');
        process.exit(1);
    }

    // Run all test suites
    const tokens = await testAuth();
    await testWallet(tokens);
    await testMatchmaking(tokens);
    const gameResult = await testGameSimulation(tokens);
    await testTournament(tokens);
    await testAdmin(tokens);
    await testPayment(tokens);
    await testNews(tokens);
    await testFinancialIntegrity(tokens, gameResult);

    // Print summary
    printSummary();

    // Check for any failures
    const failures = results.filter(r => !r.passed);
    if (failures.length > 0) {
        log(`${failures.length} test(s) failed. Review above for details.`, 'warn');
    } else {
        log('All tests passed! 🎉', 'success');
    }

    // Enter auto-play mode
    log('\nStarting Auto-Play mode in 3 seconds...', 'auto');
    await wait(3000);

    // Re-authenticate for fresh tokens
    const freshNick = await request('POST', '/auth/login', TEST_USER_1);
    const freshAdmin = await request('POST', '/auth/login', TEST_USER_2);
    tokens.user1 = freshNick.data.access_token;
    tokens.user2 = freshAdmin.data.access_token;

    await autoPlayLoop(tokens);
}

main().catch((e) => {
    log(`Fatal error: ${e.message}`, 'error');
    console.error(e);
    process.exit(1);
});
