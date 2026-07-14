# KaamSetu — India's Workforce Operating System

> **"Kaam Dhundo. Kaam Do. Saath Mein Badho."**
> Digitizing India's Labour Chowk.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                            │
│  React.js Web  │  React Native Mobile  │  Admin Dashboard  │
└─────────────┬───────────────────────────────────────────────┘
              │ HTTPS / WSS
┌─────────────▼───────────────────────────────────────────────┐
│                  NGINX API GATEWAY                          │
│     Rate limiting · SSL · Load balancing · Routing          │
└──┬─────┬──────┬──────┬──────┬──────┬──────┬──────┬─────────┘
   │     │      │      │      │      │      │      │
┌──▼─┐ ┌─▼──┐ ┌▼───┐ ┌▼────┐ ┌▼───┐ ┌▼───┐ ┌▼───┐ ┌▼────┐
│AUTH│ │USER│ │ JOB│ │ PAY │ │NOTF│ │ RT │ │ AI │ │ADMN│
│3001│ │3002│ │3003│ │3005 │ │3006│ │3007│ │8001│ │3008│
└──┬─┘ └─┬──┘ └┬───┘ └┬────┘ └┬───┘ └┬───┘ └┬───┘ └┬────┘
   │      │     │      │       │      │      │      │
┌──▼──────▼─────▼──────▼───────▼──────▼──────▼──────▼──────┐
│                    DATA LAYER                              │
│  PostgreSQL+PostGIS  │  Redis Cache  │  Kafka Events      │
└────────────────────────────────────────────────────────────┘
```

## Services

| Service | Port | Tech | Responsibility |
|---------|------|------|----------------|
| auth-service | 3001 | Node/Express | OTP, JWT, Aadhaar KYC, Face verify |
| user-service | 3002 | Node/Express | Profiles, S3 uploads, referrals, training |
| job-service | 3003 | Node/Express | Jobs CRUD, PostGIS nearby, applications, GPS check-in |
| payment-service | 3005 | Node/Express | Razorpay escrow, UPI payout, wallet, micro-loans |
| notification-service | 3006 | Node/Express | FCM push, WhatsApp, Twilio IVR, SMS |
| realtime-service | 3007 | Socket.io | Live chat, GPS tracking, SOS, job alerts |
| ai-service | 8001 | Python/FastAPI | Matching, voice, fraud, career coach, KaamBot |
| admin-service | 3008 | Node/Express | Metrics, fraud queue, SOS, analytics |

## Tech Stack

### Frontend
- **React.js** — Web app & employer dashboard
- **React Native + Expo** — iOS & Android mobile app
- **Tailwind CSS + ShadCN UI** — Component library
- **Zustand** — State management
- **React Query** — Server state & caching

### Backend
- **Node.js + Express.js** — All microservices
- **PostgreSQL 15 + PostGIS** — Primary DB with spatial queries
- **Redis 7** — Caching + Socket.io adapter
- **Apache Kafka** — Event-driven async communication
- **Socket.io** — Real-time chat, GPS, SOS

### AI Layer
- **Python 3.11 + FastAPI** — AI microservice
- **Anthropic Claude API** — KaamBot, job descriptions, career coach
- **Sentence Transformers** — Multilingual job matching
- **OpenAI Whisper** — Voice-to-text in 9 Indian languages
- **OpenCV** — Face detection & verification
- **Scikit-learn** — Fraud detection ML models

### Payments
- **Razorpay** — Escrow, UPI payouts, penny drop bank verify

### Auth & Verification
- **MSG91** — OTP SMS delivery
- **UIDAI API** — Aadhaar eKYC
- **Face verification** — OpenCV + embedding matching

### Communication
- **Firebase FCM** — Push notifications
- **WhatsApp Business API** — Job alerts, bot, applications
- **Twilio** — IVR calls, missed call onboarding

### Infrastructure
- **Docker + docker-compose** — Containerization
- **Nginx** — API gateway, rate limiting, SSL
- **AWS S3** — Media storage
- **Prometheus + Grafana** — Monitoring

---

## Quick Start

### Prerequisites
- Node.js 20+
- Python 3.11+
- Docker & docker-compose
- PostgreSQL 15 with PostGIS
- Redis 7

### 1. Clone & install
```bash
git clone https://github.com/kaamsetu/platform.git
cd kaamsetu
cp .env.example .env
# Fill in your API keys in .env
npm install
```

### 2. Start infrastructure
```bash
docker-compose -f infrastructure/docker/docker-compose.yml up -d postgres redis kafka zookeeper
```

### 3. Run migrations
```bash
psql $DATABASE_URL -f infrastructure/docker/migrations.sql
```

### 4. Start all services (dev)
```bash
# Terminal 1 — Backend services
npm run dev:services

# Terminal 2 — Web app
npm run dev:web

# Terminal 3 — Admin dashboard
npm run dev:admin

# Terminal 4 — AI service
cd services/ai && pip install -r requirements.txt && uvicorn src.main:app --reload --port 8001

# Terminal 5 — Mobile app
cd apps/mobile && npx expo start
```

### 5. Production deploy
```bash
docker-compose -f infrastructure/docker/docker-compose.yml up -d
```

---

## Project Structure

```
kaamsetu/
├── apps/
│   ├── web/                    # React.js web app
│   │   └── src/
│   │       ├── pages/          # Route pages
│   │       ├── components/     # Shared UI components
│   │       ├── hooks/          # Custom React hooks
│   │       ├── store/          # Zustand stores
│   │       ├── services/       # API client
│   │       └── providers/      # Context providers
│   ├── mobile/                 # React Native + Expo
│   │   └── src/
│   │       ├── screens/        # Screen components
│   │       ├── navigation/     # React Navigation
│   │       ├── store/          # Zustand stores
│   │       ├── services/       # API client
│   │       └── theme/          # Design tokens
│   └── admin/                  # Admin dashboard
│       └── src/pages/
├── services/
│   ├── auth/                   # OTP + JWT + KYC
│   ├── user/                   # Profile + S3 + referrals
│   ├── job/                    # Jobs + PostGIS + applications
│   ├── payment/                # Razorpay escrow + wallet
│   ├── notification/           # FCM + WhatsApp + IVR
│   ├── realtime/               # Socket.io + GPS + SOS
│   ├── ai/                     # Python FastAPI AI service
│   ├── matching/               # AI job matching worker
│   └── admin/                  # Admin APIs
├── packages/
│   ├── shared-types/           # TypeScript types (all services)
│   └── shared-utils/           # Common utilities
└── infrastructure/
    ├── nginx/                  # API gateway config
    └── docker/                 # docker-compose + migrations
```

---

## Key Features

### For Workers
- 🔍 **Nearby job search** — PostGIS ST_DWithin spatial queries
- 🎤 **Voice search** — Whisper AI in 9 Indian languages
- 🤖 **AI matching** — Sentence Transformers semantic scoring
- 📍 **GPS check-in** — Verified attendance with spoof detection
- 💰 **Escrow payments** — Razorpay held until work confirmed
- 🏦 **UPI withdrawal** — Direct bank payouts
- 💳 **Salary advance** — 0% interest based on KaamScore
- 📱 **WhatsApp jobs** — Apply without smartphone
- ☎️ **IVR system** — Feature phone support via Twilio
- 🆘 **SOS alert** — Emergency with GPS broadcast
- 🎓 **Training** — NSDC/Skill India courses
- 🛡️ **Insurance** — ₹2L accident cover

### For Employers
- 📝 **Post jobs** — With AI description & wage analysis
- 🤖 **AI matching** — Top candidates ranked by KaamScore
- 📍 **Worker tracker** — Real-time GPS map
- 💳 **Escrow** — Pay securely, release on completion
- 📊 **Analytics** — Payroll, attendance, ratings

### Platform
- **KaamScore™** — 0-1000 trust score (attendance, ratings, completion)
- **Fraud detection** — ML signals, GPS spoof, multi-account
- **Multilingual** — 9 Indian languages throughout
- **Admin dashboard** — Live metrics, SOS, fraud queue, bulk notifications

---

## API Documentation

Base URL: `https://api.kaamsetu.in/api/v1`

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /auth/send-otp | Send OTP via MSG91 |
| POST | /auth/verify-otp | Verify OTP, get JWT |
| POST | /auth/refresh | Refresh access token |
| POST | /auth/logout | Revoke tokens |

### Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /jobs/nearby | PostGIS radius search |
| GET | /jobs/:id | Job detail |
| POST | /jobs | Create job (employer) |
| POST | /jobs/:id/apply | Apply (worker) |
| POST | /jobs/:id/checkin | GPS check-in |
| POST | /jobs/:id/checkout | GPS check-out |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /payments/escrow/create | Create Razorpay order |
| POST | /payments/escrow/verify | Verify & hold in escrow |
| POST | /payments/:id/release | Release to workers |
| POST | /payments/withdraw | UPI withdrawal |
| GET | /payments/wallet | Balance + transactions |

### AI
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /ai/kaambot/chat | KaamBot conversation |
| POST | /ai/voice/transcribe | Whisper voice-to-text |
| POST | /ai/wage/analyze | Wage fairness check |
| POST | /ai/resume/generate/me | AI resume PDF |
| GET | /ai/forecast/demand/:city/:trade | Demand forecasting |

---

## License
Proprietary — KaamSetu Technologies Pvt. Ltd. © 2026
