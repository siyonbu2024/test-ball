const fs = require('fs');
const path = require('path');

const thJsonPath = path.join(__dirname, 'apps/game-client/src/lib/i18n/dictionaries/th.json');
const thJson = JSON.parse(fs.readFileSync(thJsonPath, 'utf8'));

let finalOut = '';
function log(msg) {
    console.log(msg);
    finalOut += msg + '\n';
}

function checkPrefix(prefix) {
    const keysInJson = Object.keys(thJson[prefix] || {});
    log(`\n--- Checking prefix '${prefix}' ---`);
    log(`Found ${keysInJson.length} keys in th.json.${prefix}`);

    function walk(dir, fileList = []) {
        const files = fs.readdirSync(dir);
        for (const file of files) {
            const filePath = path.join(dir, file);
            if (fs.statSync(filePath).isDirectory()) {
                walk(filePath, fileList);
            } else if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
                fileList.push(filePath);
            }
        }
        return fileList;
    }

    const srcDir = path.join(__dirname, 'apps/game-client/src');
    const codeFiles = walk(srcDir);

    const uniqueKeysInCode = new Set();
    const regex = new RegExp(`t\\(['"\`]${prefix}\\.([a-zA-Z0-9_]+)['"\`]\\)`, 'g');

    for (const file of codeFiles) {
        const content = fs.readFileSync(file, 'utf8');
        let match;
        while ((match = regex.exec(content)) !== null) {
            uniqueKeysInCode.add(match[1]);
        }
    }

    log(`Found ${uniqueKeysInCode.size} unique ${prefix}.* usages in code.`);

    const missingKeys = [...uniqueKeysInCode].filter(key => !keysInJson.includes(key));

    if (missingKeys.length > 0) {
        log('❌ MISSING KEYS:');
        missingKeys.forEach(k => log(`- ${k}`));
    } else {
        log(`✅ ALL ${prefix}.* KEYS ARE TRANSLATED!`);
    }
}

checkPrefix('gameOver');
checkPrefix('common');
checkPrefix('matchmaking');
checkPrefix('nav');
checkPrefix('profile');

fs.writeFileSync('verify-out.txt', finalOut, 'utf8');
