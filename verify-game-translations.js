const fs = require('fs');
const path = require('path');

const thJsonPath = path.join(__dirname, 'apps/game-client/src/lib/i18n/dictionaries/th.json');
const thJson = JSON.parse(fs.readFileSync(thJsonPath, 'utf8'));
const gameKeysInJson = Object.keys(thJson.game || {});
console.log(`Found ${gameKeysInJson.length} keys in th.json.game`);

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
const regex = /t\(['"]game\.([a-zA-Z0-9_]+)['"]\)/g;

for (const file of codeFiles) {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = regex.exec(content)) !== null) {
        uniqueKeysInCode.add(match[1]);
    }
}

console.log(`Found ${uniqueKeysInCode.size} unique game.* usages in code.`);

const missingKeys = [...uniqueKeysInCode].filter(key => !gameKeysInJson.includes(key));

if (missingKeys.length > 0) {
    console.log('\n❌ MISSING KEYS:');
    missingKeys.forEach(k => console.log(`- ${k}`));
} else {
    console.log('\n✅ ALL game.* KEYS ARE TRANSLATED!');
}
