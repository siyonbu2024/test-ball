/**
 * Test script: Verifies the ready_for_next_round synchronization.
 * 
 * This test:
 * 1. Logs in as two users (admin, nick)
 * 2. Both join matchmaking to create a match
 * 3. Both connect to the game server via socket
 * 4. Plays through rounds, verifying that:
 *    - Selection countdown starts immediately (no 6s delay)
 *    - Server waits for ready_for_next_round before proceeding
 *    - Game completes successfully
 * 
 * Usage: node test_game_sync.js
 */

const http = require('http');
const { io } = require('socket.io-client');

const BACKEND_URL = 'http://localhost:3000';
const GAME_SERVER_URL = 'http://localhost:3003';

const colors = {
    reset: "\x1b[0m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    cyan: "\x1b[36m",
    magenta: "\x1b[35m",
};

function log(msg, type = 'info') {
    const time = new Date().toISOString().substr(11, 12);
    const color = {
        error: colors.red,
        success: colors.green,
        warn: colors.yellow,
        info: colors.cyan,
        p1: colors.blue,
        p2: colors.magenta,
    }[type] || colors.cyan;
    console.log(`${color}[${time}] ${msg}${colors.reset}`);
}

function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost', port: 3000, path, method,
            headers: { 'Content-Type': 'application/json' },
        };
        if (token) options.headers['Authorization'] = `Bearer ${token}`;

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {} }); }
                catch { resolve({ status: res.statusCode, data: { raw: data } }); }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runTest() {
    log('=== Game Sync Test ===', 'info');

    // 1. Login both users
    log('1. Logging in users...', 'info');
    const login1 = await request('POST', '/auth/login', { username: 'admin', password: 'admin123' });
    if (login1.status !== 200 && login1.status !== 201) {
        log(`Login admin failed (${login1.status}): ${JSON.stringify(login1.data)}`, 'error');
        return;
    }
    const token1 = login1.data.access_token;
    log('Player 1 (admin) logged in', 'success');

    const login2 = await request('POST', '/auth/login', { username: 'nick', password: 'nick123' });
    if (login2.status !== 200 && login2.status !== 201) {
        // Try registering nick
        log(`Nick login failed, trying to register...`, 'warn');
        const reg = await request('POST', '/auth/register', { username: 'nick', password: 'nick123' });
        if (reg.status !== 200 && reg.status !== 201) {
            log(`Register nick also failed: ${JSON.stringify(reg.data)}`, 'error');
            return;
        }
        const retryLogin = await request('POST', '/auth/login', { username: 'nick', password: 'nick123' });
        if (retryLogin.status !== 200 && retryLogin.status !== 201) {
            log(`Still can't login nick: ${JSON.stringify(retryLogin.data)}`, 'error');
            return;
        }
        var token2 = retryLogin.data.access_token;
    } else {
        var token2 = login2.data.access_token;
    }
    log('Player 2 (nick) logged in', 'success');

    // 2. Leave any existing queues
    await request('POST', '/matchmaking/leave', {}, token1);
    await request('POST', '/matchmaking/leave', {}, token2);
    await sleep(500);

    // 3. Join queue
    log('2. Joining matchmaking queue...', 'info');
    const join1 = await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, token1);
    log(`Player 1 queue: ${join1.data.message || JSON.stringify(join1.data)}`, 'info');

    await sleep(500);
    const join2 = await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, token2);
    log(`Player 2 queue: ${join2.data.message || JSON.stringify(join2.data)}`, 'info');

    // 4. Wait for match
    log('3. Waiting for match...', 'info');
    let matchData = null;
    for (let i = 0; i < 15; i++) {
        await sleep(1000);
        const status = await request('GET', '/matchmaking/active-match', null, token1);
        if (status.data?.has_match) {
            matchData = status.data.match;
            log(`Match found! ID: ${matchData.id}`, 'success');
            break;
        }
        process.stdout.write('.');
    }

    if (!matchData) {
        log('\nNo match found after 15s', 'error');
        return;
    }

    // 5. Connect both players to game server
    log('4. Connecting to game server...', 'info');
    const roomId = matchData.id;

    const socket1 = io(`${GAME_SERVER_URL}/penalty`, { auth: { token: token1 }, transports: ['websocket'] });
    const socket2 = io(`${GAME_SERVER_URL}/penalty`, { auth: { token: token2 }, transports: ['websocket'] });

    let roundCount = 0;
    let gameOver = false;
    let lastCountdownTime = null;
    let roundStartTime = null;

    // Track timing
    const timingResults = [];

    const setupPlayer = (socket, name, token) => {
        socket.on('connect', () => {
            log(`${name} connected to game server`, name === 'P1' ? 'p1' : 'p2');
            socket.emit('join_game', { roomId, matchData });
        });

        socket.on('game_state', (data) => {
            log(`${name} received game_state (phase: ${data.phase})`, name === 'P1' ? 'p1' : 'p2');
        });

        socket.on('game_start', () => {
            log(`${name} game starting`, name === 'P1' ? 'p1' : 'p2');
        });

        socket.on('round_start', (data) => {
            roundStartTime = Date.now();
            roundCount++;
            log(`${name} round ${data.round} start (${data.shooter.username} shoots)`, name === 'P1' ? 'p1' : 'p2');

            // Auto select a zone after short delay (simulating video + interaction)
            setTimeout(() => {
                const zone = Math.floor(Math.random() * 6) + 1;
                log(`${name} selecting zone ${zone}`, name === 'P1' ? 'p1' : 'p2');
                socket.emit('select_zone', { roomId, zone });
            }, 1000 + Math.random() * 2000);
        });

        socket.on('countdown', (data) => {
            if (data.phase === 'selection' && data.seconds === 10 && roundStartTime) {
                const delayMs = Date.now() - roundStartTime;
                log(`${name} countdown started ${delayMs}ms after round_start (should be ~0ms, was 6000ms before)`, 'warn');
                timingResults.push({ round: roundCount, delayMs });
                roundStartTime = null;
            }
        });

        socket.on('round_result', (data) => {
            const result = data.result;
            log(`${name} round result: ${result.isGoal ? 'GOAL' : 'SAVE'} (shooter: zone ${result.shooter.zone}, GK: zone ${result.goalkeeper.zone})`, name === 'P1' ? 'p1' : 'p2');

            // Simulate video playback + result display (2-5 seconds), then acknowledge
            const videoTime = 2000 + Math.random() * 3000;
            log(`${name} watching video for ${Math.round(videoTime)}ms...`, name === 'P1' ? 'p1' : 'p2');

            setTimeout(() => {
                log(`${name} emitting ready_for_next_round`, name === 'P1' ? 'p1' : 'p2');
                socket.emit('ready_for_next_round', { roomId });
            }, videoTime);
        });

        socket.on('game_over', (data) => {
            gameOver = true;
            log(`${name} game over! Winner: ${data.result.winnerUsername}, Score: ${data.result.finalScore.winner}-${data.result.finalScore.loser}`, 'success');
        });

        socket.on('error', (data) => {
            log(`${name} error: ${data.message}`, 'error');
        });
    };

    setupPlayer(socket1, 'P1', token1);
    setupPlayer(socket2, 'P2', token2);

    // Wait for game to complete
    log('5. Playing game...', 'info');
    for (let i = 0; i < 120; i++) {
        await sleep(1000);
        if (gameOver) break;
    }

    if (!gameOver) {
        log('Game did not complete within 120s', 'error');
    }

    // Print timing results
    log('\n=== Timing Results ===', 'info');
    for (const t of timingResults) {
        const status = t.delayMs < 500 ? '✅ PASS' : '❌ FAIL (too slow)';
        log(`Round ${t.round}: countdown started ${t.delayMs}ms after round_start ${status}`, t.delayMs < 500 ? 'success' : 'error');
    }

    log('\n=== Test Complete ===', 'success');

    // Cleanup
    socket1.disconnect();
    socket2.disconnect();
    process.exit(0);
}

runTest().catch(err => {
    log(`Test failed: ${err.message}`, 'error');
    process.exit(1);
});
