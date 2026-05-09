const fs = require('fs');

const filePath = 'apps/game-client/src/app/profile/page.tsx';
let content = fs.readFileSync(filePath, 'utf-8');

// Fix: < div ... > => <div ...>  (opening tags with spaces around tag name and attrs)
// Pattern: `< tagname attr = "value" ... >`
content = content.replace(/< ([\w]+) ([^>]*?)>/g, (match, tag, attrs) => {
    // Normalize attribute spaces: `attr = "value"` => `attr="value"`
    const fixedAttrs = attrs.replace(/(\w+)\s*=\s*/g, '$1=');
    return `<${tag} ${fixedAttrs}>`;
});

// Fix: </div > => </div>  (closing tags with extra space)
content = content.replace(/<\/([\w]+) >/g, '</$1>');

// Fix className template strings with spaces around utility classes:
// e.g. `pb - 3 px - 4 font - medium` => `pb-3 px-4 font-medium`
// This is inside backtick template literals or className strings
content = content.replace(/(\w+) - (\w+)/g, '$1-$2');

// Fix: `w - 10 h - 10` style (already handled above)
// Fix standalone patterns like `{ activeTab === 'history' ? 'text-cyan-400' ... }`
// The class strings that had spaces `${ }` => `${}` 
content = content.replace(/\$\{ /g, '${');
content = content.replace(/ \}`/g, '}`');

fs.writeFileSync(filePath, content, 'utf-8');
console.log('Profile page syntax fixed!');
