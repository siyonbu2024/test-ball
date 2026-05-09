// Test the exact bracket visibility bug:
// 1. user1 creates a 4-team room (BRACKET_2V2)
// 2. user2 joins user1's room (target_id)
// 3. user3 calls /matchmaking/rooms — should see the room
import fetch from 'node-fetch';

const API_URL = process.env.API_URL || 'http://localhost:3000';

async function loginOrRegister(username, password = 'password123') {
    let res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
    });
    if (res.status === 401 || res.status === 404) {
        console.log(`Registering ${username}...`);
        res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, full_name: username, email: `${username}@test.com`, phone: '0000000000' }),
        });
    }
    const data = await res.json();
    if (!data.access_token) throw new Error(`Failed to login ${username}: ${JSON.stringify(data)}`);
    return data.access_token;
}

async function joinQueue(token, mode, fee, target_id) {
    const res = await fetch(`${API_URL}/matchmaking/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mode, entry_fee: fee, target_id }),
    });
    return res.json();
}

async function getRooms(token) {
    const res = await fetch(`${API_URL}/matchmaking/rooms`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
}

async function leaveQueue(token) {
    const res = await fetch(`${API_URL}/matchmaking/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    return res.json();
}

async function run() {
    const MODE = 'BRACKET_2V2';
    const FEE = 10;

    console.log('--- Setup: login 3 users ---');
    const t1 = await loginOrRegister('test_bracket_u1');
    const t2 = await loginOrRegister('test_bracket_u2');
    const t3 = await loginOrRegister('test_bracket_u3');

    console.log('--- Cleanup any leftover state ---');
    await leaveQueue(t1).catch(() => {});
    await leaveQueue(t2).catch(() => {});
    await leaveQueue(t3).catch(() => {});

    console.log('\n--- Step 1: user1 creates 4-team room ---');
    const join1 = await joinQueue(t1, MODE, FEE);
    console.log('user1 join result:', join1);
    const user1QueueId = join1.queue_id;

    console.log('\n--- Step 2: user3 (BEFORE user2 joins) checks rooms ---');
    let rooms = await getRooms(t3);
    console.log('user3 sees rooms:', JSON.stringify(rooms, null, 2));
    console.log(`-> ${MODE} rooms: ${rooms.filter ? rooms.filter(r => r.mode === MODE).length : 'N/A'}`);

    console.log('\n--- Step 3: user2 joins user1\'s room (target_id=user1QueueId) ---');
    const join2 = await joinQueue(t2, MODE, FEE, user1QueueId);
    console.log('user2 join result:', join2);

    // Wait briefly for any async ops
    await new Promise(r => setTimeout(r, 500));

    console.log('\n--- Step 4: user3 checks rooms AFTER user2 joins ---');
    rooms = await getRooms(t3);
    console.log('user3 sees rooms:', JSON.stringify(rooms, null, 2));
    if (Array.isArray(rooms)) {
        const bracketRooms = rooms.filter(r => r.mode === MODE);
        console.log(`\n*** ${MODE} rooms count: ${bracketRooms.length} ***`);
        if (bracketRooms.length === 0) {
            console.log('!!! BUG REPRODUCED: user3 cannot see the room !!!');
        } else {
            console.log('OK: user3 can see the room');
            bracketRooms.forEach(r => {
                console.log(`  - id=${r.id}, players_count=${r.players_count}/${r.max_players}, mode=${r.mode}`);
            });
        }
    }

    console.log('\n--- Cleanup ---');
    await leaveQueue(t1).catch(() => {});
    await leaveQueue(t2).catch(() => {});
    await leaveQueue(t3).catch(() => {});
}

run().catch(err => {
    console.error('FATAL:', err);
    process.exit(1);
});
