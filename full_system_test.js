
const http = require('http');
let io;
try {
    // Try standard resolution
    io = require('socket.io-client').io;
} catch (e) {
    try {
        // Try explicit relative path to root node_modules
        io = require('./node_modules/socket.io-client').io;
    } catch (e2) {
        try {
            // Try game-client path (just in case)
            io = require('./apps/game-client/node_modules/socket.io-client').io;
        } catch (e3) {
            console.error('Failed to load socket.io-client. Errors:', e.message, e2.message, e3.message);
            process.exit(1);
        }
    }
}

const API_URL = 'http://localhost:3000';
const GAME_URL = 'http://localhost:3003';
const LOG_PREFIX = '[SystemTest]';

// Color codes for console output
const colors = {
    reset: "\x1b[0m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    cyan: "\x1b[36m"
};

function log(msg, type = 'info') {
    const color = type === 'error' ? colors.red : (type === 'success' ? colors.green : colors.cyan);
    console.log(`${color}${LOG_PREFIX} ${msg}${colors.reset}`);
}

async function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
            }
        };

        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = data ? JSON.parse(data) : {};
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, data: { error: 'Parse Error', raw: data } });
                }
            });
        });

        req.on('error', (e) => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function connectSocket(token) {
    return io(`${GAME_URL}/penalty`, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false
    });
}

// ... (imports and helpers remain the same)

async function runTest() {
    log('Starting Full System Test (Auto-Play Mode)...', 'info');
    let iteration = 0;

    while (true) {
        iteration++;
        log(`\n=== Starting Auto-Play Iteration #${iteration} ===`, 'cyan');

        try {
            // 1. Authenticate
            // log('1. Authenticating Users...', 'info');
            const nickLogin = await request('POST', '/auth/login', { username: 'nick', password: 'nick123' });
            if (nickLogin.status !== 201 && nickLogin.status !== 200) throw new Error(`Nick login failed: ${JSON.stringify(nickLogin.data)}`);
            const nickToken = nickLogin.data.access_token;

            const adminLogin = await request('POST', '/auth/login', { username: 'admin', password: 'admin123' });
            if (adminLogin.status !== 201 && adminLogin.status !== 200) throw new Error(`Admin login failed: ${JSON.stringify(adminLogin.data)}`);
            const adminToken = adminLogin.data.access_token;

            // log('Logged in: Nick & Admin', 'success');

            // Get Initial Balances
            const nickProfile = await request('GET', '/auth/me', null, nickToken);
            const adminProfile = await request('GET', '/auth/me', null, adminToken);
            const nickStartBalance = nickProfile.data.balance;
            const adminStartBalance = adminProfile.data.balance;
            log(`[Iter #${iteration}] Balances - Nick: ${nickStartBalance}, Admin: ${adminStartBalance}`, 'info');

            // 2. Matchmaking
            log('2. Joining Matchmaking (QUICK_1V1, Fee: 100)...', 'info');

            // Clear previous queues
            await request('POST', '/matchmaking/leave', {}, nickToken);
            await request('POST', '/matchmaking/leave', {}, adminToken);
            await new Promise(r => setTimeout(r, 1000));

            // Join Queue
            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, nickToken);
            await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, adminToken);
            // log('Both players joined queue.', 'success');

            // Wait for match
            log('Waiting for match...', 'info');
            let matchData = null;
            for (let i = 0; i < 15; i++) {
                await new Promise(r => setTimeout(r, 1000));
                try {
                    const check = await request('GET', '/matchmaking/active-match', null, nickToken);
                    if (check.data && check.data.has_match) {
                        matchData = check.data.match;
                        break;
                    }
                } catch (e) { }
            }

            if (!matchData) {
                log('Match not found after 15s. Retrying iteration...', 'yellow');
                continue;
            }
            log(`Match Found! ID: ${matchData.id}`, 'success');

            // 3. Game Simulation
            log('3. Connecting to Game Server...', 'info');
            const nickSocket = connectSocket(nickToken);
            const adminSocket = connectSocket(adminToken);

            const gamePromise = new Promise((resolve, reject) => {
                let roundsPlayed = 0;
                let gameOver = false;

                const safeDisconnect = () => {
                    try { nickSocket.disconnect(); } catch (e) { }
                    try { adminSocket.disconnect(); } catch (e) { }
                };

                const handleGameOver = (data) => {
                    if (gameOver) return;
                    gameOver = true;
                    log(`Game Over! Winner: ${data.result.winnerUsername}`, 'success');
                    safeDisconnect();
                    resolve(data);
                };

                // Setup Listeners for Nick
                nickSocket.on('connect', () => {
                    // log('Nick Connected', 'success');
                    nickSocket.emit('join_game', { roomId: matchData.id, matchData });
                });

                nickSocket.on('game_start', () => {
                    log('Game Started!', 'success');
                });

                nickSocket.on('round_start', (data) => {
                    roundsPlayed++;
                    log(`Round ${data.round} Started. Shooter: ${data.shooter.username}, Goalie: ${data.goalkeeper.username}`, 'info');

                    // Determine action - Randomize slightly
                    const zone = Math.floor(Math.random() * 9);

                    setTimeout(() => {
                        if (data.shooter.userId === nickProfile.data.id) {
                            nickSocket.emit('select_zone', { roomId: matchData.id, zone: zone });
                            log(`Nick shoots at Zone ${zone}`, 'info');
                        } else {
                            nickSocket.emit('select_zone', { roomId: matchData.id, zone: zone });
                            log(`Nick defends Zone ${zone}`, 'info');
                        }
                    }, 500 + Math.random() * 1000);
                });

                nickSocket.on('round_result', (data) => {
                    log(`Round Result: ${data.result.outcome}. Score: Nick ${data.result.score[nickProfile.data.id]} - Admin ${data.result.score[adminProfile.data.id]}`, 'info');
                });

                nickSocket.on('game_over', handleGameOver);
                nickSocket.on('error', (err) => log(`Nick Error: ${JSON.stringify(err)}`, 'error'));

                // Setup Listeners for Admin
                adminSocket.on('connect', () => {
                    // log('Admin Connected', 'success');
                    adminSocket.emit('join_game', { roomId: matchData.id, matchData });
                });

                adminSocket.on('round_start', (data) => {
                    // Randomize Admin action too
                    const zone = Math.floor(Math.random() * 9);
                    setTimeout(() => {
                        if (data.shooter.userId === adminProfile.data.id) {
                            adminSocket.emit('select_zone', { roomId: matchData.id, zone: zone });
                            log(`Admin shoots at Zone ${zone}`, 'info');
                        } else {
                            adminSocket.emit('select_zone', { roomId: matchData.id, zone: zone });
                            log(`Admin defends Zone ${zone}`, 'info');
                        }
                    }, 1000 + Math.random() * 1000);
                });

                adminSocket.on('error', (err) => log(`Admin Error: ${JSON.stringify(err)}`, 'error'));

                // Timeout safety
                setTimeout(() => {
                    if (!gameOver) {
                        log('Game Timed Out', 'error');
                        safeDisconnect();
                        resolve(null); // Resolve null to continue loop
                    }
                }, 45000); // 45s game timeout
            });

            await gamePromise;

            // 4. Post-Game Verification
            // log('4. Verifying Balances...', 'info');
            await new Promise(r => setTimeout(r, 2000));

            const nickEndProfile = await request('GET', '/auth/me', null, nickToken);
            const adminEndProfile = await request('GET', '/auth/me', null, adminToken);

            log(`[Iter #${iteration}] End Balances - Nick: ${nickEndProfile.data.balance}, Admin: ${adminEndProfile.data.balance}`, 'info');

            // Wait before next iteration
            log('Waiting 5s before next game...', 'info');
            await new Promise(r => setTimeout(r, 5000));

        } catch (e) {
            log(`Iteration Failed: ${e.message || 'Unknown Error'}`, 'error');
            if (e.response) {
                log(`Response Status: ${e.response.status}`, 'error');
                log(`Response Data: ${JSON.stringify(e.response.data)}`, 'error');
            }
            console.error('Full Error:', e);
            await new Promise(r => setTimeout(r, 5000)); // Wait before retry
        }
    }
}

runTest();
