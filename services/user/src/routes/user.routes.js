'use strict';
const { Router } = require('express');
const multer = require('multer');
const c = require('../controllers/user.controller');
const { requireAuth } = require('@kaamsetu/shared-auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    const ok = ['image/jpeg','image/png','image/webp','video/mp4','application/pdf'].includes(file.mimetype);
    cb(ok ? null : new Error('Unsupported file type'), ok);
  },
});

const r = Router();
r.get('/me',                                    requireAuth(),           c.getMe);
r.patch('/me',                                  requireAuth(),           c.updateMe);
r.post('/me/photo',                             requireAuth(), upload.single('photo'), c.uploadPhoto);
r.post('/me/work-proof',                        requireAuth('worker'),   upload.single('media'), c.uploadWorkProof);
r.post('/me/location',                          requireAuth('worker'),   c.updateLocation);
r.post('/me/availability',                      requireAuth('worker'),   c.updateAvailability);
r.post('/me/emergency-contact',                 requireAuth(),           c.addEmergencyContact);
r.get('/me/emergency-contacts',                 requireAuth(),           c.getEmergencyContacts);
r.delete('/me/emergency-contact/:id',           requireAuth(),           c.deleteEmergencyContact);
r.post('/me/refer',                             requireAuth(),           c.createReferral);
r.get('/me/referrals',                          requireAuth(),           c.getReferrals);
r.get('/me/notifications',                      requireAuth(),           c.getNotifications);
r.patch('/me/notifications/read',               requireAuth(),           c.markNotificationsRead);
r.get('/me/training',                           requireAuth('worker'),   c.getTraining);
r.post('/me/training/:courseId/enroll',         requireAuth('worker'),   c.enrollTraining);
r.patch('/me/training/:courseId/progress',      requireAuth('worker'),   c.updateTrainingProgress);
r.get('/me/certificates',                       requireAuth('worker'),   c.getCertificates);
r.post('/me/support',                           requireAuth(),           c.createTicket);
r.get('/leaderboard',                           requireAuth(),           c.getLeaderboard);
r.get('/:id/worker',                            requireAuth(),           c.getWorkerProfile);
r.get('/:id/kaam-score',                        requireAuth(),           c.getKaamScore);
module.exports = r;
