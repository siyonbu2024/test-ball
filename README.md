# E-Sports Tournament Platform

A complete E-Sports Tournament Management Platform with financial operations and admin panel.

## 🎯 Features

### Backend (NestJS)
- ✅ **ACID-Compliant Transactions**: MongoDB sessions for financial integrity
- ✅ **JWT Authentication**: Access + Refresh tokens with role-based access
- ✅ **Wallet System**: Decimal128 precision for monetary values
- ✅ **Payment Management**: Deposit/withdrawal approval workflow
- ✅ **Tournament Operations**: Create, join, and manage tournaments
- ✅ **Admin Dashboard**: Real-time statistics and user management

### Frontend (Next.js 14)
- ✅ **Modern UI**: TailwindCSS + ShadCN UI components
- ✅ **Admin Panel**: Dashboard with statistics
- ✅ **Authentication**: JWT-based login system
- ✅ **Responsive Design**: Mobile-friendly interface

## 📁 Project Structure

```
thailand-sport-game/
├── backend/              # NestJS Backend
│   ├── src/
│   │   ├── schemas/      # Mongoose schemas
│   │   ├── auth/         # Authentication module
│   │   ├── wallet/       # Wallet service (ACID)
│   │   ├── admin/        # Admin operations
│   │   ├── payment/      # Payment requests
│   │   ├── tournament/   # Tournament management
│   │   └── user/         # User service
│   └── package.json
│
└── admin-panel/          # Next.js Admin Panel
    ├── src/
    │   ├── app/          # Pages (login, dashboard)
    │   ├── components/   # UI components
    │   └── lib/          # API client
    └── package.json
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB Replica Set (Atlas or local)

### 1. Backend Setup

```bash
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env and set MONGODB_URI to your replica set

# Start server (port 3000)
npm run start:dev
```

### 2. Frontend Setup

```bash
cd admin-panel
npm install

# Create .env.local
echo "NEXT_PUBLIC_API_URL=http://localhost:3000" > .env.local

# Start dev server (port 3001)
npm run dev
```

### 3. Create Admin User

```javascript
// Using MongoDB shell or Compass
db.users.insertOne({
  username: "admin",
  password_hash: "$2b$10$YourHashedPassword",
  roles: ["ADMIN"],
  status: "ACTIVE",
  created_at: new Date()
})

db.wallets.insertOne({
  user_id: ObjectId("admin_user_id"),
  balance: NumberDecimal("0.00"),
  last_updated: new Date()
})
```

## 📚 Documentation

- [Backend README](backend/README.md) - API documentation and setup
- [Admin Panel README](admin-panel/README.md) - Frontend documentation

## 🔑 Key Technologies

**Backend:**
- NestJS (TypeScript)
- MongoDB + Mongoose
- JWT (Passport)
- bcrypt

**Frontend:**
- Next.js 14 (App Router)
- TailwindCSS
- ShadCN UI (Radix)
- Axios

## ⚠️ Important Notes

> **MongoDB Replica Set Required**: Transaction features require a MongoDB replica set. Use MongoDB Atlas or configure a local replica set.

> **Environment Variables**: Never commit `.env` files. Use `.env.example` as a template.

## 📊 Database Schema

- **users**: User accounts with roles (USER, ADMIN, SUPER_ADMIN)
- **wallets**: User balances (Decimal128 for precision)
- **transactions**: Complete audit trail of financial operations
- **paymentrequests**: Deposit/withdrawal requests
- **tournaments**: Tournament data with participants

## 🔐 API Endpoints

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login
- `POST /auth/refresh` - Refresh token

### Admin (Requires ADMIN role)
- `GET /admin/dashboard` - Statistics
- `POST /admin/adjust-balance` - Manual adjustment
- `GET /admin/payment-requests/pending` - Pending payments
- `POST /admin/payment-requests/:id/process` - Approve/reject

### Tournaments
- `GET /tournaments` - List tournaments
- `POST /tournaments` - Create (Admin only)
- `POST /tournaments/:id/join` - Join tournament
- `POST /tournaments/:id/finish` - Finish + distribute prizes

## 🎮 Usage Flow

1. **User Registration**: Creates user + wallet automatically
2. **Deposit Request**: User submits payment slip
3. **Admin Approval**: Admin approves → wallet credited
4. **Join Tournament**: Entry fee deducted atomically
5. **Tournament Finish**: Prizes distributed via ACID transaction

## 📝 License

UNLICENSED

## 👨‍💻 Development

```bash
# Backend
cd backend
npm run start:dev    # Development mode
npm run build        # Production build
npm run test         # Run tests

# Frontend
cd admin-panel
npm run dev          # Development mode
npm run build        # Production build
npm run lint         # Lint code
```

## 🌟 Next Steps

- [ ] Add payment slip upload functionality
- [ ] Implement tournament bracket UI
- [ ] Add real-time notifications
- [ ] Create user-facing tournament portal
- [ ] Add email notifications
- [ ] Implement WebSocket for live updates

---

Built with ❤️ for E-Sports Community
