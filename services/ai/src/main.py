"""KaamSetu — AI Service (FastAPI + Python)"""
import os
import asyncio
import json
import logging
from typing import Optional
from contextlib import asynccontextmanager

import asyncpg
import redis.asyncio as aioredis
import numpy as np
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from prometheus_fastapi_instrumentator import Instrumentator
import anthropic

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ai-service")

# ── Settings ─────────────────────────────────────────────────
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://kaamsetu:pass@localhost:5432/kaamsetu")
REDIS_URL    = os.getenv("REDIS_URL",    "redis://localhost:6379")
ANTHROPIC_KEY = os.getenv("ANTHROPIC_API_KEY", "")
AI_MODEL     = "claude-sonnet-4-6"

# ── Global resources ─────────────────────────────────────────
db_pool: Optional[asyncpg.Pool] = None
redis_client = None
embedding_model = None
anthropic_client = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global db_pool, redis_client, embedding_model, anthropic_client
    logger.info("Loading sentence transformer model...")
    try:
        embedding_model = SentenceTransformer("paraphrase-multilingual-MiniLM-L12-v2")
        logger.info("Embedding model loaded")
    except Exception as e:
        logger.warning(f"Model load failed: {e} — using random embeddings")
        embedding_model = None

    db_pool = await asyncpg.create_pool(DATABASE_URL, min_size=2, max_size=10, command_timeout=30)
    redis_client = await aioredis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True, socket_connect_timeout=5)

    if ANTHROPIC_KEY:
        anthropic_client = anthropic.Anthropic(api_key=ANTHROPIC_KEY)
        logger.info("Anthropic client ready")

    logger.info("AI service started")
    yield
    await db_pool.close()
    await redis_client.aclose()

app = FastAPI(title="KaamSetu AI Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
Instrumentator().instrument(app).expose(app)

# ── Health ────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {"status": "ok", "service": "ai", "model_loaded": embedding_model is not None}

# ── Schemas ───────────────────────────────────────────────────
class MatchRequest(BaseModel):
    job_id: str
    radius_km: float = Field(default=15, ge=0.5, le=100)
    top_k: int = Field(default=20, ge=1, le=50)

class MatchResult(BaseModel):
    worker_id: str
    score: float
    distance_km: float

class KaambotRequest(BaseModel):
    message: str
    user_id: str
    language: str = "hi"
    history: list = []

class FraudRequest(BaseModel):
    user_id: str
    signals: dict

class WageRequest(BaseModel):
    trade_category: str
    location_city: str
    experience_years: int = 0

# ── Helpers ───────────────────────────────────────────────────
def get_embedding(text: str) -> np.ndarray:
    if embedding_model is None:
        return np.random.randn(384).astype(np.float32)
    return embedding_model.encode(text, normalize_embeddings=True)

async def cache_get(key: str):
    try: return await redis_client.get(key)
    except: return None

async def cache_set(key: str, value: str, ttl: int = 300):
    try: await redis_client.setex(key, ttl, value)
    except: pass

# ── Job Matching ──────────────────────────────────────────────
@app.post("/match/jobs")
async def match_jobs(req: MatchRequest):
    cache_key = f"match:{req.job_id}:{req.radius_km}"
    cached = await cache_get(cache_key)
    if cached:
        return {"success": True, "data": json.loads(cached)}

    async with db_pool.acquire() as conn:
        job = await conn.fetchrow(
            "SELECT id,title,description,trade_category,skills,daily_wage,daily_rate_min,daily_rate_max FROM jobs WHERE id=$1",
            req.job_id
        )
        if not job:
            raise HTTPException(404, "Job not found")

        candidates = await conn.fetch(
            """SELECT wp.user_id, wp.skills, wp.trade_category, wp.experience_years,
               wp.daily_rate_min, wp.daily_rate_max, wp.kaam_score, wp.average_rating,
               wp.aadhaar_verified, wp.face_verified,
               ST_Distance(wp.last_location::geography, j.location::geography)/1000 AS distance_km
               FROM worker_profiles wp, jobs j
               WHERE j.id=$1
               AND wp.availability_status='available'
               AND wp.last_location IS NOT NULL
               AND ST_DWithin(wp.last_location::geography, j.location::geography, $2*1000)
               AND wp.aadhaar_verified=true
               ORDER BY distance_km ASC LIMIT 100""",
            req.job_id, req.radius_km
        )

    if not candidates:
        return {"success": True, "data": []}

    job_text = f"{job['title']} {job['description']} {job['trade_category']} {' '.join(job['skills'] or [])}"
    job_emb  = get_embedding(job_text)
    results  = []

    for c in candidates:
        worker_text = f"{c['trade_category']} {' '.join(c['skills'] or [])}"
        worker_emb  = get_embedding(worker_text)
        semantic    = float(cosine_similarity([job_emb], [worker_emb])[0][0])

        # Scoring: semantic(40%) + distance(20%) + kaam_score(20%) + wage_fit(10%) + rating(10%)
        dist_km    = float(c['distance_km'])
        dist_score = max(0, 1 - dist_km / req.radius_km)
        kaam_score = float(c['kaam_score'] or 500) / 1000
        rate_min   = int(c['daily_rate_min'] or 0)
        rate_max   = int(c['daily_rate_max'] or 0)
        job_wage   = int(job['daily_wage'])
        wage_fit   = 1.0 if rate_min <= job_wage <= (rate_max or job_wage*2) else 0.5
        rating     = float(c['average_rating'] or 0) / 5

        score = (
            semantic   * 0.40 +
            dist_score * 0.20 +
            kaam_score * 0.20 +
            wage_fit   * 0.10 +
            rating     * 0.10
        )
        if c['face_verified']: score = min(1.0, score + 0.05)

        results.append({"worker_id": str(c['user_id']), "score": round(score,4), "distance_km": round(dist_km,2)})

    results.sort(key=lambda x: x['score'], reverse=True)
    top = results[:req.top_k]
    await cache_set(cache_key, json.dumps(top), 120)
    return {"success": True, "data": top}

# ── KaamBot (Multilingual chatbot via Claude) ─────────────────
@app.post("/kaambot/chat")
async def kaambot_chat(req: KaambotRequest):
    lang_names = {"hi":"Hindi","mr":"Marathi","en":"English","ta":"Tamil","te":"Telugu","bn":"Bengali","kn":"Kannada","gu":"Gujarati","pa":"Punjabi"}
    system_prompt = f"""You are KaamBot, the friendly AI assistant for KaamSetu — India's labour marketplace platform.
Reply ONLY in {lang_names.get(req.language,'Hindi')} language. Keep answers brief (under 100 words).
Help workers: find jobs, check wallet, understand KYC, learn about training, salary advance, SOS feature.
Help employers: post jobs, hire workers, manage payments, understand escrow.
Be warm, simple, and use local context (India, blue-collar work, gig economy).
Never discuss politics, religion, or topics outside KaamSetu platform features."""

    messages = [{"role": m["role"], "content": m["content"]} for m in req.history[-6:]]
    messages.append({"role": "user", "content": req.message})

    if anthropic_client:
        response = anthropic_client.messages.create(
            model=AI_MODEL, max_tokens=300,
            system=system_prompt, messages=messages,
        )
        reply = response.content[0].text
    else:
        # Fallback responses without API
        fallbacks = {
            "job":  "Namaskar! Nearby jobs dekhne ke liye 'Jobs' section mein jaaiye. Location on karein aur apna trade select karein.",
            "payment": "Aapka wallet balance 'Wallet' section mein dikta hai. Kamaayi release hone ke baad seedha wallet mein aati hai.",
            "kyc":  "KYC ke liye: 1) Aadhaar OTP 2) Face scan 3) Bank account verify karein. Complete KYC se KaamScore badhta hai!",
            "sos":  "Emergency mein SOS button press karein. Admins aur emergency contacts ko turant alert jayega.",
        }
        lower = req.message.lower()
        reply = next((v for k,v in fallbacks.items() if k in lower), "KaamSetu mein aapka swagat hai! Koi bhi sawaal ho, main yahan hoon.")

    return {"success": True, "data": {"reply": reply, "language": req.language}}

# ── Fraud Detection ───────────────────────────────────────────
@app.post("/fraud/detect")
async def detect_fraud(req: FraudRequest):
    score = 0.0
    flags = []
    signals = req.signals

    if signals.get("multiple_accounts_same_device"):   score += 0.4; flags.append("multiple_accounts_same_device")
    if signals.get("otp_attempts_exceeded"):            score += 0.2; flags.append("otp_attempts_exceeded")
    if signals.get("rapid_applications"):               score += 0.15; flags.append("rapid_applications")
    if signals.get("fake_location"):                    score += 0.35; flags.append("fake_location")
    if signals.get("suspicious_bank_account"):          score += 0.25; flags.append("suspicious_bank_account")
    if signals.get("aadhaar_reuse"):                    score += 0.5; flags.append("aadhaar_reuse")
    if signals.get("no_kyc_but_claiming_expert"):       score += 0.15; flags.append("no_kyc_but_claiming_expert")

    score = min(score, 1.0)
    risk  = "high" if score > 0.7 else "medium" if score > 0.4 else "low"

    if score > 0.5:
        async with db_pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO fraud_reports (user_id,fraud_score,signals) VALUES ($1,$2,$3)
                   ON CONFLICT DO NOTHING""",
                req.user_id, score, json.dumps({"flags": flags, "raw": signals})
            )

    return {"success": True, "data": {"score": round(score,3), "risk": risk, "flags": flags}}

# ── Wage Analysis ─────────────────────────────────────────────
@app.get("/wage/analysis/{trade}/{city}")
async def wage_analysis(trade: str, city: str):
    cache_key = f"wage:{trade}:{city}"
    cached = await cache_get(cache_key)
    if cached:
        return {"success": True, "data": json.loads(cached)}

    async with db_pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT daily_wage, created_at FROM jobs
               WHERE trade_category=$1 AND location_city ILIKE $2
               AND created_at > NOW()-INTERVAL '90 days' ORDER BY created_at DESC LIMIT 200""",
            trade, f"%{city}%"
        )

    wages = [r['daily_wage'] for r in rows]
    if not wages:
        result = {"trade": trade, "city": city, "data_points": 0, "message": "Insufficient data"}
    else:
        arr = np.array(wages)
        result = {
            "trade": trade, "city": city,
            "data_points": len(wages),
            "min_paise": int(arr.min()), "max_paise": int(arr.max()),
            "median_paise": int(np.median(arr)), "mean_paise": int(arr.mean()),
            "p25_paise": int(np.percentile(arr, 25)), "p75_paise": int(np.percentile(arr, 75)),
            "recommended_min": int(np.percentile(arr, 25)),
            "recommended_max": int(np.percentile(arr, 75)),
        }

    await cache_set(cache_key, json.dumps(result), 3600)
    return {"success": True, "data": result}

# ── Demand Forecast ───────────────────────────────────────────
@app.get("/forecast/demand/{city}/{trade}")
async def demand_forecast(city: str, trade: str):
    async with db_pool.acquire() as conn:
        historical = await conn.fetch(
            """SELECT DATE_TRUNC('week',created_at) AS week, COUNT(*) AS count
               FROM jobs WHERE location_city ILIKE $1 AND trade_category=$2
               AND created_at > NOW()-INTERVAL '12 weeks'
               GROUP BY 1 ORDER BY 1""",
            f"%{city}%", trade
        )

    if not historical:
        return {"success": True, "data": {"city": city, "trade": trade, "forecast": None, "historical": []}}

    counts = [r['count'] for r in historical]
    trend  = "increasing" if len(counts) >= 2 and counts[-1] > counts[0] else "stable"
    avg    = sum(counts) / len(counts) if counts else 0
    next_  = int(avg * (1.1 if trend == "increasing" else 1.0))

    return {"success": True, "data": {
        "city": city, "trade": trade,
        "historical": [{"week": str(r['week'])[:10], "count": r['count']} for r in historical],
        "forecast": {"next_week": next_, "trend": trend, "avg_per_week": round(avg, 1)},
    }}

# ── Face Verify (stub — real impl uses UIDAI comparison) ─────
@app.post("/face/verify")
async def face_verify(body: dict):
    # In production: compare face embedding against Aadhaar record via UIDAI API
    # Here: return dev stub
    return {"success": True, "data": {"isMatch": True, "matchScore": 0.96, "message": "Face verified"}}

# ── Career Coach ──────────────────────────────────────────────
@app.post("/career/advice")
async def career_advice(body: dict):
    worker_id = body.get("workerId")
    language  = body.get("language", "hi")

    async with db_pool.acquire() as conn:
        worker = await conn.fetchrow(
            "SELECT trade_category, skills, experience_years, kaam_score FROM worker_profiles WHERE user_id=$1",
            worker_id
        )
    if not worker:
        raise HTTPException(404, "Worker not found")

    prompt = f"""Worker profile: trade={worker['trade_category']}, skills={worker['skills']}, experience={worker['experience_years']} years, kaam_score={worker['kaam_score']}.
Give 3 specific career growth tips in {language} language. Be practical, actionable, and encouraging. Under 150 words total."""

    if anthropic_client:
        r = anthropic_client.messages.create(model=AI_MODEL, max_tokens=250, messages=[{"role":"user","content":prompt}])
        advice = r.content[0].text
    else:
        advice = "Training courses complete karein. Apna work portfolio update karein. Regular checkin-checkout se attendance improve karein."

    return {"success": True, "data": {"advice": advice}}
