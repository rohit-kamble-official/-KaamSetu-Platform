'use strict';
const axios  = require('axios');
const { Kafka } = require('kafkajs');
const db     = require('../config/database');
const logger = require('../config/logger');

const kafka    = new Kafka({ clientId:'matching-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'], retry:{ retries:5 } });
const producer = kafka.producer();
const consumer = kafka.consumer({ groupId:'matching-service-group' });

async function runMatching(jobId, radiusKm = 15) {
  logger.info({ jobId }, 'Running AI matching');
  try {
    let matches = [];
    try {
      const r = await axios.post(`${process.env.AI_SERVICE_URL||'http://localhost:8001'}/match/jobs`,
        { job_id: jobId, radius_km: radiusKm, top_k: 30 }, { timeout: 30000 });
      matches = r.data?.data || [];
    } catch {
      // Fallback: geo-based matching without AI
      const job = (await db.query('SELECT * FROM jobs WHERE id=$1',[jobId])).rows[0];
      if (!job) return;
      const fallback = await db.query(
        `SELECT wp.user_id AS worker_id, 0.7 AS score,
         ST_Distance(wp.last_location::geography, j.location::geography)/1000 AS distance_km
         FROM worker_profiles wp, jobs j
         WHERE j.id=$1 AND wp.availability_status='available'
         AND wp.trade_category=$2 AND wp.aadhaar_verified=true
         AND wp.last_location IS NOT NULL
         AND ST_DWithin(wp.last_location::geography, j.location::geography, $3*1000)
         ORDER BY distance_km ASC LIMIT 15`,
        [jobId, job.trade_category, radiusKm]
      );
      matches = fallback.rows;
    }

    if (!matches.length) { logger.info({ jobId }, 'No matches found'); return; }

    const job = (await db.query(`SELECT j.*,ep.company_name FROM jobs j JOIN employer_profiles ep ON ep.user_id=j.employer_id WHERE j.id=$1`,[jobId])).rows[0];
    if (!job) return;

    for (const m of matches.slice(0,15)) {
      await db.query(
        `INSERT INTO job_applications (job_id,worker_id,status,ai_match_score)
         VALUES ($1,$2,'ai_matched',$3)
         ON CONFLICT (job_id,worker_id) DO UPDATE SET ai_match_score=$3`,
        [jobId, m.worker_id, m.score]
      );
    }

    for (const m of matches.slice(0,10)) {
      await producer.send({ topic:'notification.realtime', messages:[{ key:m.worker_id, value: JSON.stringify({
        userId: m.worker_id, type:'job_match',
        vars:{ trade: job.trade_category, distance: (m.distance_km||0).toFixed(1), wage: String((job.daily_wage||0)/100) },
        data:{ jobId },
      })}] }).catch(()=>{});
    }

    logger.info({ jobId, count: matches.length }, 'AI matching complete');
  } catch(e) { logger.error({ e, jobId }, 'Matching failed'); }
}

async function startConsumer() {
  try {
    await producer.connect();
    await consumer.connect();
    await consumer.subscribe({ topics:['job.created','job.applied','worker.profile_updated'] });
    await consumer.run({ eachMessage: async ({ topic, message }) => {
      const d = JSON.parse(message.value.toString());
      if (topic==='job.created')            await runMatching(d.jobId, d.radiusKm||15);
      if (topic==='job.applied')            await runMatching(d.jobId, 20);
      if (topic==='worker.profile_updated') {
        const jobs = await db.query(
          `SELECT j.id FROM jobs j WHERE j.status='active'
           AND ST_DWithin(j.location::geography,(SELECT last_location::geography FROM worker_profiles WHERE user_id=$1 AND last_location IS NOT NULL),20000)
           LIMIT 5`, [d.workerId]
        ).catch(()=>({rows:[]}));
        for (const j of jobs.rows) await runMatching(j.id);
      }
    }});
    logger.info('Match consumer started');
  } catch(e) { logger.warn(e,'Kafka not available — matching degraded'); }
}

module.exports = { startConsumer, runMatching };
