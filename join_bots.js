
const axios = require('axios');

const API_URL = 'http://localhost:3000';
const users = ['bot1', 'bot2', 'bot3', 'bot4', 'bot5', 'bot6', 'bot7'];

async function login(username) {
    try {
        const response = await axios.post(`${API_URL}/auth/login`, {
            username,
            password: 'password'
        });
        return response.data;
    } catch (error) {
        console.error(`Login failed for ${username}:`, error.message);
        return null;
    }
}

async function joinQueue(token, mode, entryFee) {
    try {
        await axios.post(
            `${API_URL}/matchmaking/join`,
            { mode, entry_fee: entryFee },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        console.log(`Joined queue: ${mode} fee=${entryFee}`);
    } catch (error) {
        console.error(`Join queue failed:`, error.message);
    }
}

async function run() {
    const args = process.argv.slice(2);
    const mode = args[0] || 'BRACKET_2V2'; // BRACKET_2V2 (4 players) or BRACKET_4V4 (8 players)
    const count = parseInt(args[1]) || 3; // Number of bots to join
    const delay = parseInt(args[2]) || 3000; // Delay between joins (ms)

    console.log(`Simulating ${count} bots joining ${mode} every ${delay}ms...`);

    for (let i = 0; i < count; i++) {
        const username = users[i];
        if (!username) break;

        console.log(`[${i + 1}/${count}] Bot ${username} logging in...`);
        const loginData = await login(username);

        if (loginData && loginData.access_token) {
            await joinQueue(loginData.access_token, mode, 100);
            console.log(`Bot ${username} joined!`);
        }

        if (i < count - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    console.log('Simulation complete.');
}

run();
