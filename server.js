const {execSync, spawn} = require('child_process');
const fs = require('fs');
const port = process.env.PORT || 8080;
const uuid = process.env.APP_ID;
const path = process.env.APP_ROUTE || '/api';
if (!uuid) { console.error('APP_ID required'); process.exit(1); }
if (!fs.existsSync('./core')) {
  execSync('curl -fsSL -o core.tar.gz https://github.com/SagerNet/sing-box/releases/download/v1.11.15/sing-box-1.11.15-linux-amd64.tar.gz && tar xzf core.tar.gz --strip-components=1 sing-box-1.11.15-linux-amd64/sing-box && mv sing-box core && chmod +x core && rm core.tar.gz', {stdio:'inherit'});
}
const cfg = {log:{level:'warn'},inbounds:[{type:'vless',tag:'in',listen:'0.0.0.0',listen_port:Number(port),users:[{uuid}],transport:{type:'ws',path}}],outbounds:[{type:'direct',tag:'out'}]};
fs.writeFileSync('config.json', JSON.stringify(cfg));
const child = spawn('./core', ['run','-c','config.json'], {stdio:'inherit'});
child.on('exit', c => process.exit(c ?? 1));
