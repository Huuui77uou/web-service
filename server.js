const {spawn} = require('child_process');
const fs = require('fs');
const https = require('https');
const zlib = require('zlib');
const port = process.env.PORT || 8080;
const uuid = process.env.APP_ID;
const path = process.env.APP_ROUTE || '/api';
if (!uuid) { console.error('APP_ID required'); process.exit(1); }
const CORE_URL = 'https://github.com/SagerNet/sing-box/releases/download/v1.11.15/sing-box-1.11.15-linux-amd64.tar.gz';
function download(url, redirects) {
  return new Promise((resolve, reject) => {
    https.get(url, {headers: {'User-Agent': 'node'}}, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if (redirects <= 0) return reject(new Error('too many redirects'));
        return resolve(download(res.headers.location, redirects - 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('download HTTP ' + res.statusCode)); }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}
function extractCore(tarBuf) {
  let off = 0;
  while (off + 512 <= tarBuf.length) {
    const name = tarBuf.toString('utf8', off, off + 100).replace(/\0.*$/, '');
    if (!name) break;
    const size = parseInt(tarBuf.toString('utf8', off + 124, off + 136).trim() || '0', 8);
    const type = String.fromCharCode(tarBuf[off + 156]);
    const dataStart = off + 512;
    if ((type === '0' || type === '\0') && name.endsWith('/sing-box')) {
      fs.writeFileSync('./core', tarBuf.subarray(dataStart, dataStart + size), {mode: 0o755});
      return true;
    }
    off = dataStart + Math.ceil(size / 512) * 512;
  }
  return false;
}
async function ensureCore() {
  if (fs.existsSync('./core')) return;
  const gz = await download(CORE_URL, 5);
  const tar = zlib.gunzipSync(gz);
  if (!extractCore(tar)) throw new Error('core binary not found in archive');
}
ensureCore().then(() => {
  const cfg = {log: {level: 'warn'}, inbounds: [{type: 'vless', tag: 'in', listen: '0.0.0.0', listen_port: Number(port), users: [{uuid}], transport: {type: 'ws', path}}], outbounds: [{type: 'direct', tag: 'out'}]};
  fs.writeFileSync('config.json', JSON.stringify(cfg));
  const child = spawn('./core', ['run', '-c', 'config.json'], {stdio: 'inherit'});
  child.on('exit', c => process.exit(c ?? 1));
}).catch(e => { console.error(e); process.exit(1); });
