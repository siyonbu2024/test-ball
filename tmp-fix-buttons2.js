const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, 'apps', 'game-client', 'src');
const pagePath = path.join(baseDir, 'app', 'profile', 'page.tsx');
let content = fs.readFileSync(pagePath, 'utf-8');

// Replace the string
content = content.replace(
    /className="text-sm text-emerald-400 hover:text-emerald-300 underline"[ \n\r\t]*>[ \n\r\t]*แก้ไข[ \n\r\t]*<\/button>/g,
    `className="text-sm text-emerald-400 hover:text-emerald-300 underline"\n                            >\n                                {t('profile.edit')}\n                            </button>`
);

content = content.replace(
    /className="text-sm text-slate-400 hover:text-white"[ \n\r\t]*disabled=\{savingBank\}[ \n\r\t]*>[ \n\r\t]*ยกเลิก[ \n\r\t]*<\/button>/g,
    `className="text-sm text-slate-400 hover:text-white"\n                                    disabled={savingBank}\n                                >\n                                    {t('profile.cancel')}\n                                </button>`
);

content = content.replace(
    /\{savingBank && <Loader2 className="w-3 h-3 animate-spin" \/>\}[ \n\r\t]*บันทึก[ \n\r\t]*<\/button>/g,
    `{savingBank && <Loader2 className="w-3 h-3 animate-spin" />}\n                                    {t('profile.save')}\n                                </button>`
);

fs.writeFileSync(pagePath, content, 'utf-8');
console.log("Done fixing the buttons.");
