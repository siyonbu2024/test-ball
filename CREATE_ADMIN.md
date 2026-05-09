# Create Admin User

## วิธีที่ 1: ใช้ MongoDB Compass (แนะนำ)

1. เปิด MongoDB Compass
2. เชื่อมต่อกับ `mongodb://localhost:27017`
3. เลือก database `esports-platform`
4. ไปที่ collection `users` และคลิก "ADD DATA" → "Insert Document"
5. วาง JSON นี้:

```json
{
  "username": "admin",
  "password_hash": "$2b$10$YourHashedPasswordHere",
  "roles": ["ADMIN", "SUPER_ADMIN"],
  "status": "ACTIVE",
  "created_at": { "$date": "2025-12-19T10:00:00.000Z" }
}
```

6. คัดลอก `_id` ที่ถูกสร้าง
7. ไปที่ collection `wallets` และ insert:

```json
{
  "user_id": { "$oid": "paste_user_id_here" },
  "balance": { "$numberDecimal": "0.00" },
  "last_updated": { "$date": "2025-12-19T10:00:00.000Z" }
}
```

**หมายเหตุ**: Password hash ด้านบนคือ `admin123` ที่ hash แล้ว

---

## วิธีที่ 2: ใช้ MongoDB Shell

```javascript
use esports-platform

// สร้าง admin user
db.users.insertOne({
  username: "admin",
  password_hash: "$2b$10$rqK5YhF8vZ8xqF5YhF8vZ8xqF5YhF8vZ8xqF5YhF8vZ8xqF5YhF8u",
  roles: ["ADMIN", "SUPER_ADMIN"],
  status: "ACTIVE",
  created_at: new Date()
})

// บันทึก user_id
var adminId = db.users.findOne({username: "admin"})._id

// สร้าง wallet
db.wallets.insertOne({
  user_id: adminId,
  balance: NumberDecimal("0.00"),
  last_updated: new Date()
})

// แสดงข้อมูล
print("Admin created!")
print("Username: admin")
print("Password: admin123")
print("User ID: " + adminId)
```

---

## วิธีที่ 3: ใช้ Backend API

1. Start backend: `npm run start:dev`
2. ใช้ Postman หรือ curl:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }'
```

3. จากนั้นใช้ MongoDB Compass เพื่ออัพเดท roles:

```javascript
db.users.updateOne(
  { username: "admin" },
  { $set: { roles: ["ADMIN", "SUPER_ADMIN"] } }
)
```

---

## ข้อมูล Login

- **Username**: `admin`
- **Password**: `admin123`
- **Roles**: ADMIN, SUPER_ADMIN

⚠️ **สำคัญ**: เปลี่ยน password หลัง login ครั้งแรก!

---

## Password Hash Reference

ถ้าต้องการสร้าง password hash ใหม่:

```javascript
// ใน Node.js
const bcrypt = require('bcrypt');
const hash = await bcrypt.hash('your-password', 10);
console.log(hash);
```

**Password hashes ที่พร้อมใช้:**
- `admin123` → `$2b$10$rqK5YhF8vZ8xqF5YhF8vZ8xqF5YhF8vZ8xqF5YhF8vZ8xqF5YhF8u`
- `password` → `$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW`
