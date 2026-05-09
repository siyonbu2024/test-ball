const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, 'apps', 'game-client', 'src');
const pagePath = path.join(baseDir, 'app', 'profile', 'page.tsx');
let content = fs.readFileSync(pagePath, 'utf-8');

const replacements = [
    {
        from: /ประวัติการแข่งขัน\s*\{activeTab === 'history' && \(/g,
        to: "{t('profile.matchHistory')}\n                        {activeTab === 'history' && ("
    },
    {
        from: /ประวัติธุรกรรม\s*\{activeTab === 'transactions' && \(/g,
        to: "{t('profile.transactionHistory')}\n                        {activeTab === 'transactions' && ("
    },
    {
        from: /className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-colors"\s*>\s*ยกเลิก\s*<\/button>/g,
        to: `className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-colors"\n                            >\n                                {t('profile.cancel')}\n                            </button>`
    },
    {
        from: /className="flex-1 py-3 bg-cyan-500 hover:bg-cyan-400 text-white font-bold rounded-xl transition-colors"\s*>\s*เพิ่มข้อมูล\s*<\/button>/g,
        to: `className="flex-1 py-3 bg-cyan-500 hover:bg-cyan-400 text-white font-bold rounded-xl transition-colors"\n                            >\n                                {t('profile.addInfo')}\n                            </button>`
    },
    {
        from: /ระบบจะดำเนินการถอนเงิน<br \/>\s*ภายใน 30 นาที - 12 ชม./g,
        to: "{t('profile.withdrawSuccessDesc')}"
    },
    {
        from: /className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors"\s*>\s*รับทราบ\s*<\/button>/g,
        to: `className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors"\n                        >\n                            {t('profile.acknowledge')}\n                        </button>`
    },
    {
        from: /: 'ยืนยันการถอนเงิน'}/g,
        to: ": t('profile.confirmWithdraw')}"
    }
];

for (const { from, to } of replacements) {
    content = content.replace(from, to);
}

fs.writeFileSync(pagePath, content, 'utf-8');
console.log("Done fixing remaining strings.");
