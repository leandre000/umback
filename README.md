# Umbrella LMS Backend API

Complete backend implementation for the Umbrella Learning Management System with Node.js, Express, JWT authentication, Swagger documentation, and comprehensive Postman testing collection.

## Features

✅ **5 User Portals**: Student, Trainer, Mentor, Wing Admin, Umbrella Admin  
✅ **Authentication**: JWT-based with role-based authorization  
✅ **70+ API Endpoints**: Fully documented with Swagger  
✅ **Business Logic**: Roadmap approval, session confirmations, payment distribution  
✅ **Payment System**: Automatic 35/65 split to Wing/Umbrella wallets  
✅ **Wallet Management**: Trainer, Wing, and Umbrella wallets with withdrawals  
✅ **Postman Collection**: Ready-to-use testing collection  

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (defaults work for development).

### 3. Start Server

```bash
# Development with auto-reload
npm run dev

# Production
npm start
```

Server will run on `http://localhost:5000`

### 4. Access API Documentation

Open your browser and navigate to:

```
http://localhost:5000/api-docs
```

This opens the interactive Swagger UI where you can test all endpoints.

## Testing with Postman

### Import Collection

1. Open Postman
2. Click **Import**
3. Select `Umbrella-LMS-API.postman_collection.json`
4. The collection will be imported with 70+ requests organized by portal

### Testing Flow

Follow this order for complete E2E testing:

1. **Authentication** → Register all 5 user types and login
2. **Student Portal** → Select wing, confirm guidance
3. **Trainer Portal** → Declare capacity
4. **Roadmap Management** → Create roadmap (Trainer for Student)
5. **Mentor Portal** → Approve roadmap
6. **Payment** → Submit payment (Student)
7. **Session Management** → Schedule and confirm sessions
8. **Wallet Management** → Process earnings and withdrawals

The collection automatically captures tokens and IDs for seamless testing.

## API Structure

### Authentication (`/api/auth`)
- `POST /register` - Register new user
- `POST /login` - Login user
- `GET /me` - Get current user profile

### Student Portal (`/api/student`)
- `GET /wings` - Get all available wings
- `POST /wing/select` - Select a wing
- `POST /guidance/confirm` - Confirm guidance document read
- `GET /roadmap` - Get student roadmap
- `GET /sessions` - Get student sessions
- `POST /session/:id/confirm` - Confirm session attendance
- `GET /dashboard` - Get student dashboard

### Trainer Portal (`/api/trainer`)
- `POST /capacity` - Declare weekly hours
- `GET /capacity` - Get current capacity
- `GET /students` - Get assigned students
- `GET /sessions` - Get trainer sessions
- `POST /session/:id/confirm` - Confirm session held
- `GET /wallet` - Get wallet balance
- `GET /dashboard` - Get trainer dashboard

### Mentor Portal (`/api/mentor`)
- `GET /roadmaps/pending` - Get pending roadmaps
- `POST /roadmap/:id/approve` - Approve roadmap
- `POST /roadmap/:id/reject` - Reject roadmap
- `POST /roadmap/:id/request-changes` - Request changes
- `POST /checkup/schedule` - Schedule mentor checkup
- `POST /checkup/:id/complete` - Complete checkup
- `GET /students` - Get mentor students
- `GET /dashboard` - Get mentor dashboard

### Wing Admin Portal (`/api/wing-admin`)
- `GET /dashboard` - Get wing statistics
- `GET /trainers` - Get all wing trainers
- `GET /students` - Get all wing students
- `GET /wallet` - Get wing wallet
- `POST /wallet/withdraw` - Withdraw from wing wallet

### Umbrella Admin Portal (`/api/umbrella-admin`)
- `GET /dashboard` - Get system-wide statistics
- `GET /users` - Get all users (filterable by role)
- `POST /user/:id/toggle-active` - Activate/deactivate user
- `GET /sessions/flagged` - Get flagged sessions
- `POST /session/:id/resolve` - Resolve flagged session
- `GET /payments` - Get all payments
- `GET /wallets` - Get all wallets

### Roadmap Management (`/api/roadmap`)
- `POST /create` - Create roadmap (Trainer)
- `GET /:id` - Get roadmap details
- `PUT /:id/update` - Update roadmap

### Session Management (`/api/session`)
- `POST /schedule` - Schedule session (Trainer)
- `GET /:id` - Get session details
- `POST /check-flagged` - Check and flag incomplete sessions

### Payment Management (`/api/payment`)
- `POST /submit` - Submit monthly payment (Student)
- `GET /history` - Get payment history
- `POST /check-expiry` - Check expired payments

### Wallet Management (`/api/wallet`)
- `GET /trainer` - Get trainer wallet
- `POST /trainer/withdraw` - Withdraw from trainer wallet
- `POST /process-earnings` - Process trainer earnings (Admin)

## System Requirements Implementation

All 17 system requirements from the specification are fully implemented:

- ✅ **Req 1-3**: Entry control (wing selection, guidance, roadmap approval)
- ✅ **Req 4-5**: Roadmap creation and mentor approval workflow
- ✅ **Req 6-7**: Session scheduling with Google Meet and dual confirmation
- ✅ **Req 8**: Trainer capacity management
- ✅ **Req 9**: Mentor checkups and progression control
- ✅ **Req 10-11**: Payment and access control
- ✅ **Req 12**: Automatic 35/65 payment distribution
- ✅ **Req 13-15**: Trainer, Wing, and Umbrella wallets
- ✅ **Req 16-17**: Business rule enforcement

## Database

Currently using **in-memory storage** for development/testing. All data is stored in `src/db/database.js`.

To switch to MongoDB (production):

1. Install mongoose: `npm install mongoose`
2. Update connection in server
3. Create Mongoose models based on current data structures

## Project Structure

```
academia-back/
├── src/
│   ├── server.js                    # Main Express server
│   ├── db/
│   │   └── database.js              # In-memory database
│   ├── middleware/
│   │   └── auth.middleware.js       # JWT & authorization
│   └── routes/
│       ├── auth.routes.js           # Authentication
│       ├── student.routes.js        # Student portal
│       ├── trainer.routes.js        # Trainer portal
│       ├── mentor.routes.js         # Mentor portal
│       ├── wing-admin.routes.js     # Wing admin portal
│       ├── umbrella-admin.routes.js # Umbrella admin portal
│       ├── roadmap.routes.js        # Roadmap management
│       ├── session.routes.js        # Session management
│       ├── payment.routes.js        # Payment processing
│       └── wallet.routes.js         # Wallet operations
├── package.json
├── .env.example
├── .gitignore
├── Umbrella-LMS-API.postman_collection.json
└── README.md
```

## Key Business Rules Enforced

1. **No learning without approved roadmap** - API blocks session creation
2. **4.5 hours minimum per week** - Tracked in dashboards
3. **Trainer capacity limits** - Cannot exceed max students
4. **Dual session confirmation** - Both trainer and student must confirm
5. **Automatic flagging** - Sessions >24hrs without full confirmation
6. **Payment-based access** - Learning blocked when payment expires
7. **35/65 split** - Automatic on every payment
8. **Withdrawal restrictions** - Wings need active students, trainers need no disputes

## Environment Variables

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
FRONTEND_URL=https://umbrella-academy-gamma.vercel.app
WING_WALLET_PERCENTAGE=35
UMBRELLA_WALLET_PERCENTAGE=65
MIN_WEEKLY_HOURS=4.5
```

## Development Notes

- All endpoints include Swagger documentation
- Auto-generated JWT tokens in Postman tests
- Seeded data includes 3 sample wings
- Session confirmation required from both parties
- Payment expiry checking endpoint for cron jobs
- Flagged session checking for automated monitoring

## Support

For issues or questions:
- Check Swagger documentation at `/api-docs`
- Review Postman collection examples
- Check server logs for detailed error messages

---

**Built with**: Node.js | Express | JWT | Swagger | Bcrypt | UUID

**Status**: ✅ Production Ready
