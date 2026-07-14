# KaamSetu Architecture

## Overview
KaamSetu is a **microservices-based SaaS platform** for India's blue-collar workforce, built with Node.js (JavaScript) microservices, React web/admin apps, React Native mobile, Python AI service, and a full DevOps stack.

## Services
| Service | Port | Technology | Responsibility |
|---------|------|-----------|----------------|
| auth-service | 3001 | Node.js + Express | OTP auth, JWT, KYC (Aadhaar/Face/Bank) |
| user-service | 3002 | Node.js + Express | Profiles, training, referrals, wallet, notifications |
| job-service | 3003 | Node.js + Express | CRUD jobs, applications, attendance, GPS check-in |
| matching-service | 3004 | Node.js + Express | AI-powered job-worker matching via Kafka |
| payment-service | 3005 | Node.js + Express | Razorpay escrow, wallet, salary advance, webhooks |
| notification-service | 3006 | Node.js + Express | FCM push, WhatsApp, SMS (MSG91), Kafka consumer |
| realtime-service | 3007 | Node.js + Socket.IO | WebSockets, chat, live GPS, SOS, Kafka bridge |
| admin-service | 3008 | Node.js + Express | Admin APIs: metrics, fraud, disputes, bulk actions |
| ai-service | 8001 | Python + FastAPI | Matching ML, KaamBot (Claude), fraud detection, wage analysis |
| nginx | 80/443 | Nginx | API gateway, rate limiting, SSL termination |

## Data Flow
```
Client → Nginx → Service → PostgreSQL (PostGIS)
                       → Redis (cache/sessions)
                       → Kafka (async events)
                       → AI Service (ML inference)
```

## Key Patterns
- **JWT + Refresh Tokens** — 15min access, 30d refresh with rotation
- **Escrow Payments** — Razorpay order → hold → release after checkout
- **AI Matching** — Kafka event triggers sentence-transformer matching
- **Multilingual** — 9 Indian languages (hi/mr/en/ta/te/bn/kn/gu/pa)
- **KaamScore** — Composite score: attendance(30%) + rating(30%) + punctuality(20%) + completion(20%)
- **PostGIS** — Geospatial queries for nearby jobs, check-in proximity
