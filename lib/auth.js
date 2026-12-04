const crypto = require('node:crypto');

const equal = (a,b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(String(a)).digest(),
  crypto.createHash('sha256').update(String(b)).digest()
);

const configured = () =>
  /^\d{7}$/.test(process.env.APP_PASSWORD || '') &&
  (process.env.SESSION_SECRET || '').length >= 32;

const sign = value => crypto
  .createHmac('sha256', process.env.SESSION_SECRET)
  .update(value + ':' + process.env.APP_PASSWORD)
  .digest('hex');

function valid(req) {
  if (!configured()) return false;
  const token = (req.headers.cookie || '')
    .split(';')
    .map(s => s.trim())
    .find(s => s.startsWith('__Host-reis_session='))
    ?.split('=')[1];

  if (!token) return false;

  const [expiry, mac, ...rest] = token.split('.');

  return !rest.length &&
    /^\d+$/.test(expiry) &&
    Number(expiry) > Date.now() &&
    !!mac && equal(mac, sign(expiry));
}

function guard(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (valid(req)) return true;
  res.status(configured() ? 401 : 503)
    .json({error: 'Login required'});
  return false;
}

function cookie() {
  const expiry = String(Date.now() + 7 * 86400000);
  return `__Host-reis_session=${expiry}.${sign(expiry)}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`;
}

module.exports = {equal, configured, valid, guard, cookie};
