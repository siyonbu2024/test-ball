const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, 'apps', 'game-client', 'src');
const pagePath = path.join(baseDir, 'app', 'profile', 'page.tsx');
let content = fs.readFileSync(pagePath, 'utf-8');

// Replace the string
content = content.replace(
    /<Wallet className="w-5 h-5"[ \n\r\t]*\/>[ \n\r\t]*ถอนเงิน/g,
    `<Wallet className="w-5 h-5" />\n                        {t('profile.withdraw')}`
);

fs.writeFileSync(pagePath, content, 'utf-8');
console.log("Done fixing the withdrawal button.");
