
import fetch from 'node-fetch'; // Ensure node-fetch is installed or use global fetch if Node 18+

const API_URL = 'http://localhost:3000'; // Adjust if backend port differs
const USERS = [
    { username: 'test_user_1', password: 'password123' },
    { username: 'test_user_2', password: 'password123' },
    { username: 'test_user_3', password: 'password123' },
    { username: 'test_user_4', password: 'password123' },
    { username: 'test_user_5', password: 'password123' },
    { username: 'test_user_6', password: 'password123' },
    { username: 'test_user_7', password: 'password123' },
    { username: 'test_user_8', password: 'password123' },
];

async function loginOrRegister(user) {
    try {
        let res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(user)
        });

        if (res.status === 401 || res.status === 404) {
            console.log(`Registering ${user.username}...`);
            res = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(user)
            });
        }

        const data = await res.json();
        if (data.access_token) {
            console.log(`Logged in ${user.username}`);
            return data.access_token;
        } else {
            console.error(`Failed to login ${user.username}:`, data);
            return null;
        }
    } catch (error) {
        console.error(`Error logging in ${user.username}:`, error.message);
        return null;
    }
}

async function joinQueue(token, mode, fee) {
    try {
        const res = await fetch(`${API_URL}/matchmaking/join`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ mode, entry_fee: fee })
        });
        const data = await res.json();
        console.log(`Joined queue:`, data);
        return data;
    } catch (error) {
        console.error(`Error joining queue:`, error.message);
    }
}

async function checkStatus(token, username) {
    try {
        const res = await fetch(`${API_URL}/matchmaking/status`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await res.json();
        // console.log(`${username} status:`, data);
        return data;
    } catch (error) {
        console.error(`Error checking status for ${username}:`, error.message);
    }
}

async function run() {
    console.log('Starting 8 Teams Verification...');

    const tokens = [];
    for (const user of USERS) {
        const token = await loginOrRegister(user);
        if (token) tokens.push({ token, username: user.username });
    }

    if (tokens.length < 8) {
        console.error('Not enough users logged in.');
        return;
    }

    console.log('Joining queues...');
    for (const { token } of tokens) {
        await joinQueue(token, 'BRACKET_4V4', 100);
        await new Promise(r => setTimeout(r, 500)); // Stagger joins slightly
    }

    console.log('Checking for match...');
    let allMatched = false;
    let attempts = 0;
    while (!allMatched && attempts < 20) {
        await new Promise(r => setTimeout(r, 2000));
        attempts++;

        const status1 = await checkStatus(tokens[0].token, tokens[0].username);
        if (status1 && !status1.in_queue) {
            // If receiving { in_queue: false } it might mean matched or error
            // Use getActiveMatch to check if matched
            const matchRes = await fetch(`${API_URL}/matchmaking/active`, {
                headers: { 'Authorization': `Bearer ${tokens[0].token}` }
            });
            const matchData = await matchRes.json();

            if (matchData.has_match) {
                console.log('Match Found!', matchData.match._id);
                console.log('Match Mode:', matchData.match.mode);
                console.log('Players:', matchData.match.players.map(p => p.username));
                console.log('Bracket Teams:', JSON.stringify(matchData.match.bracket_info.teams, null, 2));
                allMatched = true;
            } else {
                console.log('Waiting for match... (User 1 not in queue but no active match?)');
            }
        } else {
            console.log(`User 1 Waiting... Players in queue: ${status1 ? status1.waiting_players?.length : '?'}`);
        }
    }
}

run();
