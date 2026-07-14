'use strict';

function ok(res, data, statusCode = 200) {
  return res.status(statusCode).json({ success: true, data });
}

function created(res, data) { return ok(res, data, 201); }

function fail(res, code, message, statusCode = 400) {
  return res.status(statusCode).json({ success: false, error: { code, message } });
}

function paginated(res, rows, meta) {
  return res.json({ success: true, data: rows, meta });
}

module.exports = { ok, created, fail, paginated };
