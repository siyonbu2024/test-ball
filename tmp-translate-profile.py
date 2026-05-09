import json
import os
import re

def update_dict(lang_file, new_keys, profile_dict_updates=None):
    with open(lang_file, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    if profile_dict_updates:
        for k, v in profile_dict_updates.items():
            if 'profile' not in data:
                data['profile'] = {}
            if isinstance(v, dict) and k in data['profile']:
                data['profile'][k].update(v)
            else:
                data['profile'][k] = v

    with open(lang_file, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=4)

    return data

# Dictionary updates
th_updates = {
    "transactionTypes": {
        "deposit": "เติมเงิน",
        "withdrawal": "ถอนเงิน",
        "entryFee": "ค่าสมัคร",
        "prize": "รางวัล",
        "refund": "คืนเงิน"
    },
    "withdrawSuccessTitle": "ส่งคำขอถอนเงินสำเร็จ",
    "withdrawSuccessDesc": "ระบบจะดำเนินการถอนเงินภายใน 30 นาที - 12 ชม.",
    "acknowledge": "รับทราบ"
}

en_updates = {
    "transactionTypes": {
        "deposit": "Deposit",
        "withdrawal": "Withdrawal",
        "entryFee": "Entry Fee",
        "prize": "Prize",
        "refund": "Refund"
    },
    "withdrawSuccessTitle": "Withdrawal Successful",
    "withdrawSuccessDesc": "The system will process your withdrawal within 30 mins - 12 hours.",
    "acknowledge": "Acknowledge"
}

zh_updates = {
    "transactionTypes": {
        "deposit": "存款",
        "withdrawal": "提款",
        "entryFee": "报名费",
        "prize": "奖金",
        "refund": "退款"
    },
    "withdrawSuccessTitle": "提款申请成功",
    "withdrawSuccessDesc": "系统将在 30 分钟到 12 小时内处理您的提款。",
    "acknowledge": "我知道了"
}

base_dir = r"d:\Patwasin-product\Thailand-sport-game\thailand-sport-game\apps\game-client\src"
dict_dir = os.path.join(base_dir, "lib", "i18n", "dictionaries")

update_dict(os.path.join(dict_dir, "th.json"), {}, th_updates)
update_dict(os.path.join(dict_dir, "en.json"), {}, en_updates)
update_dict(os.path.join(dict_dir, "zh.json"), {}, zh_updates)

# Now, refactor page.tsx
page_path = os.path.join(base_dir, "app", "profile", "page.tsx")
with open(page_path, "r", encoding='utf-8') as f:
    content = f.read()

# Add import
if "import { useLanguage }" not in content:
    content = content.replace("import { authApi,", "import { useLanguage } from '@/lib/i18n/LanguageContext'\nimport { authApi,")

# Add useLanguage hook inside component
if "const { t } = useLanguage()" not in content:
    content = content.replace("export default function ProfilePage() {", "export default function ProfilePage() {\n    const { t } = useLanguage()")

# Replacements mapping string to t('...') wrapped in appropriate syntax
replacements = {
    "'กรุณากรอกข้อมูลให้ครบทุกช่อง'": "t('profile.notifications.fillAllFields')",
    "'บันทึกข้อมูลธนาคารสำเร็จ'": "t('profile.notifications.saveBankSuccess')",
    "'บันทึกไม่สำเร็จ กรุณาลองใหม่'": "t('profile.notifications.saveBankFailed')",
    "'กรุณาเลือกไฟล์รูปภาพเท่านั้น'": "t('profile.notifications.invalidImage')",
    "'ขนาดไฟล์ใหญ่เกินไป (สูงสุด 50MB)'": "t('profile.notifications.imageTooLarge')",
    "'อัพโหลดรูปโปรไฟล์สำเร็จ'": "t('profile.notifications.uploadSuccess')",
    "'อัพโหลดรูปไม่สำเร็จ กรุณาลองใหม่'": "t('profile.notifications.uploadFailed')",
    "'ขั้นต่ำการถอน 300 บาท'": "t('profile.notifications.withdrawMin')",
    "'ยอดเงินไม่เพียงพอ'": "t('profile.notifications.insufficientFunds')",
    "'ส่งคำขอไม่สำเร็จ'": "t('profile.notifications.withdrawFailed')",
    
    # functions
    "case 'DEPOSIT': return 'เติมเงิน'": "case 'DEPOSIT': return t('profile.transactionTypes.deposit')",
    "case 'WITHDRAWAL': return 'ถอนเงิน'": "case 'WITHDRAWAL': return t('profile.transactionTypes.withdrawal')",
    "case 'ENTRY_FEE': return 'ค่าสมัคร'": "case 'ENTRY_FEE': return t('profile.transactionTypes.entryFee')",
    "case 'PRIZE': return 'รางวัล'": "case 'PRIZE': return t('profile.transactionTypes.prize')",
    "case 'REFUND': return 'คืนเงิน'": "case 'REFUND': return t('profile.transactionTypes.refund')",
    
    # JSX content
    ">โปรไฟล์<": ">{t('profile.title')}<",
    ">ยอดเงินในกระเป๋า<": ">{t('profile.walletBalance')}<",
    ">ถอนเงิน<": ">{t('profile.withdraw')}<",
    ">ข้อมูลธนาคาร<": ">{t('profile.bankInfo')}<",
    ">แก้ไข<": ">{t('profile.edit')}<",
    ">ยกเลิก<": ">{t('profile.cancel')}<",
    ">บันทึก<": ">{t('profile.save')}<",
    ">ธนาคาร<": ">{t('profile.bank')}<",
    ">เลขบัญชี<": ">{t('profile.accountNumber')}<",
    ">ชื่อบัญชี<": ">{t('profile.accountName')}<",
    ">เลือกธนาคาร<": ">{t('profile.selectBank')}<",
    'placeholder="เลขบัญชี"': 'placeholder={t("profile.accountNumber")}',
    'placeholder="ชื่อบัญชี"': 'placeholder={t("profile.accountName")}',
    ">คะแนน<": ">{t('profile.points')}<",
    ">แมตช์<": ">{t('profile.matches')}<",
    ">ชนะ<": ">{t('profile.wins')}<",
    ">ประวัติการแข่งขัน<": ">{t('profile.matchHistory')}<",
    ">ประวัติธุรกรรม<": ">{t('profile.transactionHistory')}<",
    ">ยังไม่มีประวัติการแข่งขัน<": ">{t('profile.noMatchHistory')}<",
    ">ยังไม่มีประวัติธุรกรรม<": ">{t('profile.noTransactionHistory')}<",
    "'ขอถอนเงิน (รออนุมัติ)'": "t('profile.withdrawPending')",
    "'ขอถอนเงิน (ถูกปฏิเสธ)'": "t('profile.withdrawRejected')",
    ">แจ้งถอนเงิน<": ">{t('profile.withdrawRequest')}<",
    ">จำนวนเงินที่ต้องการถอน<": ">{t('profile.withdrawAmount')}<",
    ">ขั้นต่ำ 300.00 บาท<": ">{t('profile.minWithdrawal').replace('{amount}', '300.00')}<",
    ">คงเหลือ: ฿{(profile?.balance || 0).toLocaleString()}<": ">{t('profile.remainingBalance').replace('{amount}', (profile?.balance || 0).toLocaleString())}<",
    ">ยืนยันการถอนเงิน<": ">{t('profile.confirmWithdraw')}<",
    ">กรุณาเพิ่มข้อมูลธนาคาร<": ">{t('profile.pleaseAddBankInfo')}<",
    "ท่านต้องเพิ่มข้อมูลธนาคารให้ครบถ้วน<br />ก่อนทำรายการถอนเงิน": "{t('profile.mustAddBankInfo')}",
    ">เพิ่มข้อมูล<": ">{t('profile.addInfo')}<",
    ">ส่งคำขอถอนเงินสำเร็จ<": ">{t('profile.withdrawSuccessTitle')}<",
    "ระบบจะดำเนินการถอนเงิน<br />\n                                    ภายใน 30 นาที - 12 ชม.": "{t('profile.withdrawSuccessDesc')}",
    ">รับทราบ<": ">{t('profile.acknowledge')}<",
    "'VICTORY'": "t('profile.history.victory')",
    "'DEFEAT'": "t('profile.history.defeat')",
    "สมาชิกตั้งแต่ ": "{t('profile.memberSince')} ",
    "Entry: ฿": "{t('profile.history.entry')} ฿"
}

for k, v in replacements.items():
    content = content.replace(k, v)

# Update the code that writes remaining amount
# >คงเหลือ ฿{(item as Transaction).balance_after?.toFixed(2) || '-'}<
# Should translate into {t('profile.remainingBalance').replace('{amount}', (item as Transaction).balance_after?.toFixed(2) || '-')}
content = content.replace("คงเหลือ ฿{(item as Transaction).balance_after?.toFixed(2) || '-'}", "{t('profile.remainingBalance').replace('{amount}', String((item as Transaction).balance_after?.toFixed(2) || '-'))}")

# "VS" stays "VS"

with open(page_path, "w", encoding='utf-8') as f:
    f.write(content)

print("Done refactoring translations.")
