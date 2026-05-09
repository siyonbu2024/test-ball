const cp = require('child_process');
const fs = require('fs');
const content = cp.execSync('git show "HEAD:apps/game-client/src/app/profile/page.tsx"', { encoding: 'utf-8' });
fs.writeFileSync('apps/game-client/src/app/profile/page.tsx', content, 'utf-8');
console.log('Restored profile page successfully!');
