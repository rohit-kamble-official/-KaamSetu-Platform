# KaamSetu Security Guide

## Authentication
- OTP via MSG91 (SMS), 6-digit, 2-min TTL, 3 max attempts, 60s cooldown
- JWT Access Token: 15 minutes, RS256 signed
- JWT Refresh Token: 30 days, rotated on each refresh, blacklisted on logout
- Device fingerprinting for suspicious login detection

## Data Compliance (India)
- **Aadhaar**: AES-256-CBC encrypted hash stored; raw number never persisted; UIDAI API only
- **Face Biometrics**: Image processed by AI and deleted immediately; only embedding stored
- **Bank Account**: Stored encrypted; penny-drop verification via Razorpay
- **Consent**: Explicit KYC consent recorded in audit_logs

## Security Headers (Nginx)
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Frame-Options: SAMEORIGIN`
- `X-Content-Type-Options: nosniff`
- `Content-Security-Policy` with strict directives

## Rate Limiting
- OTP send: 3 requests/minute per IP
- API global: 100 requests/15min per IP
- Payment endpoints: 15 requests/15min per IP

## Infrastructure
- All inter-service communication on private Docker network
- Database passwords randomized per deployment
- Redis password required
- Secrets via environment variables only (never committed)
