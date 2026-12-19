import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function minor(value, currency) {
  const decimals = currency === 'NGN' ? 2 : 8;
  if (typeof value !== 'string' || !new RegExp(`^\\d{1,18}(?:\\.\\d{1,${decimals}})?$`).test(value)) throw Error('Invalid amount precision');
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole + fraction.padEnd(decimals, '0'));
  if (result <= 0n) throw Error('Amount must be positive');
  return result.toString();
}
const string = (v, pattern = /^[\w .:@+-]{1,160}$/) => {
  if (typeof v !== 'string' || !pattern.test(v)) throw Error('Invalid input');
  return v;
};
export function createServer(config, timeout = 20000) {
  const base = new URL(config.apiUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw Error('Invalid API URL');
  const provider = config.provider ? { provider: string(config.provider) } : {};
  return http.createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(value)); };
    try {
      const host = `http://${req.headers.host}`;
      const url = new URL(req.url, host);
      if (req.method === 'GET' && ['/', '/app.js', '/style.css'].includes(url.pathname)) {
        const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        res.writeHead(200, {'Content-Type': file.endsWith('html') ? 'text/html' : file.endsWith('js') ? 'text/javascript' : 'text/css', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"});
        return res.end(await readFile(new URL(file, import.meta.url)));
      }
      let body = {};
      if (req.method === 'POST') {
        if (req.headers.origin !== host || req.headers['content-type'] !== 'application/json') return send(403, {error:{message:'Same-origin JSON requests required'}});
        let raw = ''; for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 8192) throw Error('Request too large'); }
        body = JSON.parse(raw);
      }
      let path, payload, key;
      if (req.method === 'GET' && url.pathname === '/api/banks') path = '/v1/reference/banks?' + new URLSearchParams({currency:'NGN', ...provider});
      else if (req.method === 'GET' && url.pathname === '/api/status') path = '/v1/transactions/ref/' + encodeURIComponent(string(url.searchParams.get('reference'), /^[a-z0-9_-]{8,64}$/));
      else if (req.method === 'POST' && url.pathname === '/api/verify') {
        path = '/v1/verify/account'; payload = {currency:'NGN', bank_id:string(body.bank_id), account_number:string(body.account_number, /^\d{6,20}$/), ...provider};
      } else if (req.method === 'POST' && url.pathname === '/api/payout') {
        if (!['NGN','USDT'].includes(body.currency)) throw Error('Unsupported currency');
        key = string(body.key, /^[a-z0-9-]{16,64}$/);
        const destination = body.currency === 'NGN' ? {type:'bank_account', bank_id:string(body.bank_id), account_number:string(body.account_number, /^\d{6,20}$/), account_name:string(body.account_name, /^.{1,160}$/u)} : {type:'crypto_wallet', address:string(body.address), network:string(body.network, /^[a-z0-9_-]{1,30}$/)};
        payload = {currency:body.currency, amount:minor(body.amount, body.currency), reference:string(body.reference, /^[a-z0-9_-]{8,64}$/), destination, ...provider}; path = '/v1/transactions/payout';
      } else return send(404, {error:{message:'Not found'}});
      try {
        const upstream = await fetch(new URL(path, base), {method:payload ? 'POST':'GET', headers:{Authorization:`Bearer ${config.apiKey}`, 'Content-Type':'application/json', ...(key ? {'Idempotency-Key':key}: {})}, body:payload ? JSON.stringify(payload):undefined, signal:AbortSignal.timeout(timeout), redirect:'error'});
        const value = await upstream.json();
        // Redact even if an upstream error accidentally echoes credentials.
        const safe = JSON.stringify(value).split(config.apiKey).join('[redacted]');
        res.writeHead(upstream.status, {'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(safe);
      } catch { send(502, {error:{message:'Upstream unavailable or timed out. Check status using the retained reference before trying again.'}}); }
    } catch { send(400, {error:{message:'Invalid request. Check the entered values.'}}); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const {default: config} = await import('./config.js');
    if (!config.apiKey?.trim() || !config.apiUrl) throw Error('Set apiUrl and apiKey in config.js');
    const port = config.port ?? 3003;
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
    createServer(config).listen(port, '127.0.0.1', () => console.log(`Payout demo: http://127.0.0.1:${port}`));
  } catch { console.error('Cannot start. Copy config.example.js to config.js and set a valid API URL, API key, and port.'); process.exitCode = 1; }
}
