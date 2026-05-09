const fs = require('fs');

const filePath = 'apps/game-client/src/app/profile/page.tsx';
let content = fs.readFileSync(filePath, 'utf-8');

// Fix trailing space before > in opening tags: `<div className="..." >` => `<div className="...">`
content = content.replace(/" >/g, '">');

// Fix: `{ /* ... */ }` style comments with extra spaces
// These are fine in JSX, but let's clean them up: `{/* Tag */}` 
content = content.replace(/\{\/\* (.*?) \*\/ \}/g, '{/* $1 */}');

// Fix: `{ activeTab` etc - { followed by space in expression
content = content.replace(/\{ ([\w])/g, '{$1');

fs.writeFileSync(filePath, content, 'utf-8');
console.log('Trailing space cleanup done!');
