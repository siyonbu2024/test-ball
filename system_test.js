const https = require('http');

const BASE_URL = 'http://localhost:3000';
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

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = data ? JSON.parse(data) : {};
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    console.error('Failed to parse response:', data);
                    resolve({ status: res.statusCode, data: { error: 'Parse Error', raw: data } });
                }
            });
        });

        req.on('error', (e) => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function runTest() {
    try {
        log('Starting System Test...', 'info');

        // 1. authenticate
        log('1. Authenticating Users...', 'info');
        const nickLogin = await request('POST', '/auth/login', { username: 'nick', password: 'nick123' });
        if (nickLogin.status !== 200 && nickLogin.status !== 201) throw new Error(`Nick login failed: ${JSON.stringify(nickLogin.data)}`);
        const nickToken = nickLogin.data.access_token;

        const adminLogin = await request('POST', '/auth/login', { username: 'admin', password: 'admin123' });
        if (adminLogin.status !== 200 && adminLogin.status !== 201) throw new Error(`Admin login failed: ${JSON.stringify(adminLogin.data)}`);
        const adminToken = adminLogin.data.access_token;

        log(`Logged in: Nick (Token len: ${nickToken?.length}), Admin (Token len: ${adminToken?.length})`, 'success');

        // Get Profiles
        const nickProfile = await request('GET', '/auth/me', null, nickToken);
        const adminProfile = await request('GET', '/auth/me', null, adminToken);
        log(`Nick Balance: ${nickProfile.data.balance}`, 'info');
        log(`Admin Balance: ${adminProfile.data.balance}`, 'info');

        const initialNickBalance = nickProfile.data.balance;

        // 2. Quick Match Test
        log('2. Testing Quick Match (1v1)...', 'info');
        // Nick joins
        const nickJoin = await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, nickToken);
        if (nickJoin.status !== 201) log(`Nick Join Warning: ${JSON.stringify(nickJoin.data)}`, 'yellow'); // Might default to 201
        log(`Nick joined queue: ${nickJoin.data.message}`, 'success');

        // Admin joins
        const adminJoin = await request('POST', '/matchmaking/join', { mode: 'QUICK_1V1', entry_fee: 100 }, adminToken);
        log(`Admin joined queue: ${adminJoin.data.message}`, 'success');

        // Check for match
        log('Waiting for match...', 'info');
        await new Promise(r => setTimeout(r, 2000));

        const nickMatch = await request('GET', '/matchmaking/active-match', null, nickToken);
        if (!nickMatch.data.has_match) {
            log('Match NOT found for Nick!', 'error');
        } else {
            log(`Match Found! ID: ${nickMatch.data.match.id}`, 'success');

            // Complete Match (Simulate Game Server)
            // Need match_id and winner_id
            const matchId = nickMatch.data.match.id;
            const winnerId = nickProfile.data.id; // Nick wins

            log(`Completing Match: ${matchId}, Winner: ${winnerId}`, 'info');
            const complete = await request('POST', '/matchmaking/complete', { match_id: matchId, winner_id: winnerId }); // No token needed usually for internal API, but might need if guarded. Controller said 'No JWT required'.

            if (complete.status === 201 || complete.status === 200) {
                log(`Match Completed. Prize: ${complete.data.prize}`, 'success');
            } else {
                log(`Match Complete Failed: ${JSON.stringify(complete.data)}`, 'error');
            }
        }

        // Check Balance After Match
        const nickProfileAfter = await request('GET', '/auth/me', null, nickToken);
        log(`Nick Balance After Match: ${nickProfileAfter.data.balance} (Started: ${initialNickBalance})`, 'info');

        // 3. Tournament Test
        log('3. Testing Tournament...', 'info');
        // Create Tournament
        const tournamentData = {
            name: `Test Tournament ${Date.now()}`,
            mode: 'QUICK_1V1',
            entry_fee: 50,
            max_participants: 2,
            prize_pool: 100 // Optional?
        };
        const createTourn = await request('POST', '/tournaments', tournamentData, adminToken);
        if (createTourn.status !== 201) throw new Error(`Create Tournament Failed: ${JSON.stringify(createTourn.data)}`);
        const tournId = createTourn.data.id;
        log(`Tournament Created: ${tournId}`, 'success');

        // Join Tournament
        const joinTournNick = await request('POST', `/tournaments/${tournId}/join`, {}, nickToken);
        log(`Nick Joined Tournament: ${joinTournNick.data.message}`, 'success');

        // Admin Joins (as player 2)
        const joinTournAdmin = await request('POST', `/tournaments/${tournId}/join`, {}, adminToken);
        log(`Admin Joined Tournament: ${joinTournAdmin.data.message}`, 'success');

        // Start Tournament
        const startTourn = await request('POST', `/tournaments/${tournId}/start`, {}, adminToken);
        if (startTourn.status === 200 || startTourn.status === 201) {
            log('Tournament Started!', 'success');
        } else {
            log(`Start Tournament Failed: ${JSON.stringify(startTourn.data)}`, 'error');
        }

        // Finish Tournament
        // Need to provide rankings
        const rankings = [
            { user_id: nickProfile.data.id, rank: 1, prize: 90 },
            { user_id: adminProfile.data.id, rank: 2, prize: 0 }
        ];
        const finishTourn = await request('POST', `/tournaments/${tournId}/finish`, { rankings }, adminToken);
        if (finishTourn.status === 200 || finishTourn.status === 201) {
            log('Tournament Finished!', 'success');
        } else {
            log(`Finish Tournament Failed: ${JSON.stringify(finishTourn.data)}`, 'error');
        }

        // 4. Admin Add Balance
        log('4. Testing Admin Add Balance...', 'info');
        const addBalance = await request('POST', '/admin/adjust-balance', {
            user_id: nickProfile.data.id,
            amount: 500,
            remark: 'Test Add Balance'
        }, adminToken);

        if (addBalance.status === 201) {
            log(`Added 500 to Nick. New Balance: ${addBalance.data.new_balance}`, 'success');
        } else {
            log(`Add Balance Failed: ${JSON.stringify(addBalance.data)}`, 'error');
        }

        // Final Dashboard Check
        const finalNickProfile = await request('GET', '/auth/me', null, nickToken);
        log(`Final Nick Balance: ${finalNickProfile.data.balance}`, 'info');
        log('Test Completed Successfully.', 'success');

    } catch (e) {
        log(`Test Failed: ${e.message}`, 'error');
        console.error(e);
    }
}

runTest();
