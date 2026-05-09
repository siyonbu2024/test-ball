const https = require('http');

const BASE_URL = 'http://localhost:3000';
const LOG_PREFIX = '[AutoPlay]';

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
                    // console.error('Failed to parse response:', data);
                    resolve({ status: res.statusCode, data: { error: 'Parse Error', raw: data } });
                }
            });
        });

        req.on('error', (e) => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function simulateOpponent() {
    try {
        log('Starting Opponent Simulation...', 'info');

        // Args: node simulate_match.js <username> <password> <fee> <mode>
        const username = process.argv[2] || 'admin';
        const password = process.argv[3] || 'admin123';
        const fee = process.argv[4] ? parseInt(process.argv[4]) : 100;
        const mode = process.argv[5] || 'QUICK_1V1';

        log(`Target: User=${username}, Mode=${mode}, Fee=${fee}`, 'info');

        log(`1. Logging in as ${username}...`, 'info');
        const login = await request('POST', '/auth/login', { username, password });

        if (login.status !== 200 && login.status !== 201) {
            throw new Error(`Login failed: ${JSON.stringify(login.data)}`);
        }
        const token = login.data.access_token;
        log('Logged in successfully.', 'success');

        // 2. Join Queue
        log(`2. Joining Queue (${mode}, ${fee})...`, 'info');

        // Ensure any previous queue is left (best effort)
        await request('POST', '/matchmaking/leave', {}, token);

        // Wait a bit to ensure clean state
        await new Promise(r => setTimeout(r, 500));

        const join = await request('POST', '/matchmaking/join', { mode, entry_fee: fee }, token);

        if (join.status === 201 || join.status === 200) {
            log(`Joined Queue: ${join.data.message}`, 'success');
        } else {
            // It might return 400 if already in queue, but we tried to leave. 
            // Or maybe insufficient funds.
            throw new Error(`Join Failed: ${JSON.stringify(join.data)}`);
        }

        log('Waiting for match to be formed...', 'info');

        // Poll for match status a few times
        for (let i = 0; i < 60; i++) { // Increased wait time to 60s
            await new Promise(r => setTimeout(r, 1000));
            const matchStatus = await request('GET', '/matchmaking/active-match', null, token);

            if (matchStatus.data && matchStatus.data.has_match) {
                log(`Match Found! ID: ${matchStatus.data.match.id}`, 'success');
                log('Simulation Complete. You should see the "Match Found" screen on your client.', 'success');
                return;
            }
            process.stdout.write('.');
        }

        log('\nNo match found after 60 seconds. Is the other player in the queue?', 'yellow');

    } catch (e) {
        log(`Simulation Failed: ${e.message}`, 'error');
    }
}

simulateOpponent();
