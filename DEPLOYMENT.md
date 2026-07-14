# KaamSetu — Production Deployment Guide

## Quick Start (Windows + Docker Desktop)

### Prerequisites
- Docker Desktop 4.x+ (with WSL2 backend enabled)
- Node.js 20+ (for local dev)
- VS Code with Docker extension

### Step 1 — Clone & Configure

```cmd
cd C:\Projects
git clone <your-repo> kaamsetu
cd kaamsetu

copy .env.example .env
```

Open `.env` and fill in **ALL** `REPLACE_ME` values. Critical ones for local dev:

```env
JWT_SECRET=<run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
JWT_REFRESH_SECRET=<same as above, different value>
AADHAAR_ENCRYPT_KEY=<run: node -e "console.log(require('crypto').randomBytes(16).toString('hex'))">
DB_PASSWORD=KaamSetu_Dev_2024!
REDIS_PASSWORD=KaamSetu_Redis_2024!
GRAFANA_PASSWORD=admin123
```

### Step 2 — Start All Services

```cmd
docker-compose -f infrastructure/docker/docker-compose.yml up -d
```

Or from VS Code: right-click `docker-compose.yml` → **Compose Up**

### Step 3 — Verify All Containers

```cmd
docker-compose -f infrastructure/docker/docker-compose.yml ps
```

All services should show `Up (healthy)`.

### Step 4 — Check Health Endpoints

```cmd
curl http://localhost/health
curl http://localhost:9090   (Prometheus)
curl http://localhost:3100   (Grafana — login admin / your GRAFANA_PASSWORD)
```

### Step 5 — Run Frontend

```cmd
npm install
npm run dev:web
```

Open http://localhost:5173

---

## Service Ports Reference

| Service       | Internal Port | External (Docker) |
|--------------|:---:|:---:|
| Nginx         | 80  | 80, 443 |
| Auth          | 3001 | — (via Nginx) |
| User          | 3002 | — |
| Job           | 3003 | — |
| Matching      | 3004 | — |
| Payment       | 3005 | — |
| Notification  | 3006 | — |
| Realtime (WS) | 3007 | — |
| Admin         | 3008 | — |
| AI (Python)   | 8001 | — |
| PostgreSQL    | 5432 | 5432 |
| Redis         | 6379 | 6379 |
| Kafka         | 9092 | 9092 |
| Prometheus    | 9090 | 9090 |
| Grafana       | 3000 | 3100 |

---

## Common Windows Docker Commands

```cmd
# Start everything
docker-compose -f infrastructure/docker/docker-compose.yml up -d

# Stop everything
docker-compose -f infrastructure/docker/docker-compose.yml down

# View logs for a service
docker logs kaamsetu-auth -f

# Rebuild a specific service after code change
docker-compose -f infrastructure/docker/docker-compose.yml build auth-service
docker-compose -f infrastructure/docker/docker-compose.yml up -d auth-service

# Full rebuild (if dependencies changed)
docker-compose -f infrastructure/docker/docker-compose.yml up -d --build

# Open shell in a container
docker exec -it kaamsetu-postgres psql -U kaamsetu -d kaamsetu

# Check DB tables
docker exec kaamsetu-postgres psql -U kaamsetu -d kaamsetu -c "\dt"
```

---

## Development Without Docker

For faster iteration, run infrastructure via Docker and services locally:

```cmd
# Start only infrastructure
docker-compose -f infrastructure/docker/docker-compose.yml up -d postgres redis kafka zookeeper

# Install all deps
npm install

# Start individual service
cd services/auth
npm run dev

# In another terminal
cd services/job
npm run dev
```

---

## Troubleshooting

### "Cannot connect to PostgreSQL"
- Ensure `DB_PASSWORD` in `.env` matches `POSTGRES_PASSWORD`
- Wait for health check: `docker-compose ps` should show `(healthy)` for postgres

### "Redis AUTH failed"
- Ensure `REDIS_PASSWORD` is set in `.env`
- The `REDIS_URL` must include password: `redis://:yourpassword@localhost:6379`

### "Kafka connection refused"
- Kafka takes ~30s to start. Services will retry automatically.
- Check: `docker logs kaamsetu-kafka`

### "JWT_SECRET is required"
- Generate and set in `.env`:
  ```
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```

### "AADHAAR_ENCRYPT_KEY must be 32 bytes hex"
- Generate: `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`
- This produces 32 hex chars = 16 bytes = valid for AES-256-CBC

### Port conflicts
- If port 80 is in use: change Nginx port in docker-compose.yml `"80:80"` → `"8080:80"`
- Update `ALLOWED_ORIGINS` and `VITE_API_URL` accordingly

### Windows line endings (CRLF)
- If you see `\r` errors in containers:
  ```
  git config --global core.autocrlf false
  ```
  Then re-clone the repo.

---

## Running Tests

```cmd
# All tests
npm test

# Single service
cd services/auth
npm test

# With coverage
npm test -- --coverage
```

---

## Production Deployment Checklist

- [ ] All `REPLACE_ME` env vars filled with real secrets
- [ ] JWT secrets are 64+ random bytes (not guessable)
- [ ] `NODE_ENV=production` set
- [ ] `ALLOWED_ORIGINS` set to your actual domain(s)
- [ ] Razorpay switched from test to live keys
- [ ] Firebase project configured
- [ ] SSL certificates in `infrastructure/nginx/ssl/`
- [ ] Database backups configured
- [ ] Monitoring alerts set up in Grafana

