'use strict';
const { Kafka }   = require('kafkajs');
const admin       = require('firebase-admin');
const axios       = require('axios');
const db          = require('../config/database');
const logger      = require('../config/logger');

// Firebase init (lazy)
let fbApp;
function getFirebase() {
  if (fbApp) return fbApp;
  fbApp = admin.initializeApp({
    credential: admin.credential.cert({
      projectId:   process.env.FIREBASE_PROJECT_ID || 'kaamsetu-dev',
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL || 'dev@kaamsetu-dev.iam.gserviceaccount.com',
      privateKey:  (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g,'\n'),
    }),
  }, 'kaamsetu');
  return fbApp;
}

const TEMPLATES = {
  job_match:            { hi:{ t:'🔔 नया काम!',   b:'{{distance}} km पर {{trade}} – ₹{{wage}}/दिन' }, en:{ t:'🔔 New Job!',     b:'{{trade}} job {{distance}}km away – ₹{{wage}}/day' } },
  payment_released:     { hi:{ t:'💰 पेमेंट!',    b:'₹{{amount}} wallet में आई' },                   en:{ t:'💰 Payment!',     b:'₹{{amount}} credited to wallet' } },
  application_update:   { hi:{ t:'📋 Update',     b:'Job application {{status}} हुई' },               en:{ t:'📋 Update',       b:'Application {{status}}' } },
  kyc_update:           { hi:{ t:'✅ KYC',         b:'{{step}} verified!' },                           en:{ t:'✅ KYC',          b:'{{step}} verified!' } },
  training_complete:    { hi:{ t:'🎓 Training!',  b:'{{course}} complete!' },                          en:{ t:'🎓 Training!',    b:'{{course}} completed!' } },
  sos_alert:            { hi:{ t:'🆘 SOS Alert',  b:'{{name}} को मदद चाहिए' },                        en:{ t:'🆘 SOS Alert',    b:'{{name}} needs help' } },
  schedule_reminder:    { hi:{ t:'⏰ काम याद',    b:'कल {{time}} बजे {{employer}} जाना है' },         en:{ t:'⏰ Reminder',      b:'Report to {{employer}} at {{time}}' } },
  chat_message:         { hi:{ t:'💬 संदेश',      b:'{{sender}}: {{preview}}' },                       en:{ t:'💬 Message',      b:'{{sender}}: {{preview}}' } },
  admin_broadcast:      { hi:{ t:'📢 KaamSetu',   b:'{{body}}' },                                      en:{ t:'📢 KaamSetu',     b:'{{body}}' } },
};

function render(type, lang, vars) {
  const tpl = (TEMPLATES[type]||{})[lang] || (TEMPLATES[type]||{})['en'] || { t: type, b: '' };
  let title = tpl.t, body = tpl.b;
  for (const [k,v] of Object.entries(vars||{})) { title = title.replaceAll(`{{${k}}}`,v); body = body.replaceAll(`{{${k}}}`,v); }
  return { title, body };
}

async function dispatch(userId, type, vars, data) {
  const u = await db.query(`SELECT u.language FROM users u WHERE u.id=$1`, [userId]);
  if (!u.rows[0]) return;
  const lang = u.rows[0].language || 'hi';
  const { title, body } = render(type, lang, vars);
  await db.query(`INSERT INTO notifications (user_id,type,title,body,data) VALUES ($1,$2,$3,$4,$5)`, [userId, type, title, body, JSON.stringify(data||{})]);
  try {
    const fb  = getFirebase();
    const dev = await db.query(`SELECT fcm_token FROM user_devices WHERE user_id=$1 AND fcm_token IS NOT NULL`, [userId]);
    for (const { fcm_token } of dev.rows) {
      await admin.messaging(fb).send({ token: fcm_token, notification:{ title, body }, data: Object.fromEntries(Object.entries(data||{}).map(([k,v])=>[k,String(v)])), android:{ priority:'high' } }).catch(()=>{});
    }
  } catch {}
}

async function sendWhatsApp(phone, message) {
  if (!process.env.WHATSAPP_ACCESS_TOKEN) { logger.debug({ phone }, '[DEV] WhatsApp skipped'); return; }
  await axios.post(`https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { messaging_product:'whatsapp', to:`91${phone}`, type:'text', text:{ body: message } }, { headers:{ Authorization:`Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` } }).catch(e => logger.warn(e,'WhatsApp send failed'));
}

async function startConsumer() {
  const kafka    = new Kafka({ clientId:'notification-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] });
  const consumer = kafka.consumer({ groupId:'notification-service-group' });
  try {
    await consumer.connect();
    await consumer.subscribe({ topics:['payment.released','application.status_updated','kyc.completed','sos.triggered','training.completed','notification.realtime','payment.escrow_held'] });
    await consumer.run({ eachMessage: async ({ topic, message }) => {
      const d = JSON.parse(message.value.toString());
      switch (topic) {
        case 'payment.released':
          for (const wid of d.workerIds||[]) await dispatch(wid,'payment_released',{ amount:String((d.perWorkerPayout||0)/100) });
          break;
        case 'payment.escrow_held':
          if (d.employerId) { const j = await db.query('SELECT title FROM jobs WHERE id=$1',[d.jobId]); await dispatch(d.employerId,'payment_received',{ amount:String((d.amount||0)/100) }); }
          break;
        case 'application.status_updated':
          if (d.worker_id) await dispatch(d.worker_id,'application_update',{ status: d.newStatus==='hired'?'✅ selected':'❌ not selected' });
          break;
        case 'kyc.completed':
          if (d.userId) await dispatch(d.userId,'kyc_update',{ step: d.step||'KYC' });
          break;
        case 'sos.triggered':
          const admins = await db.query(`SELECT id FROM users WHERE role IN ('admin','super_admin') AND is_active=true`);
          const user   = await db.query('SELECT name,phone FROM users WHERE id=$1',[d.userId]);
          for (const a of admins.rows) await dispatch(a.id,'sos_alert',{ name: user.rows[0]?.name||'A worker' });
          for (const p of d.emergencyContacts||[]) await sendWhatsApp(p,`🆘 KaamSetu SOS: ${user.rows[0]?.name||'worker'} needs help at lat:${d.lat},lng:${d.lng}. Call 112.`);
          break;
        case 'training.completed':
          if (d.workerId) await dispatch(d.workerId,'training_complete',{ course: d.courseName||'Training' });
          break;
        case 'notification.realtime':
          if (d.userId) await dispatch(d.userId, d.type||'admin_broadcast', d.vars||{ body: d.body||'' }, d.data);
          break;
      }
    }});
    logger.info('Notification consumer started');
  } catch(e) { logger.warn(e,'Kafka consumer not started — running in degraded mode'); }
}

module.exports = { startConsumer, dispatch };
