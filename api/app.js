const fs=require('node:fs');
const path=require('node:path');
const {valid,configured}=require('../lib/auth');

module.exports=(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('Content-Type','text/html; charset=utf-8');
 if(!configured())return res.status(503).send('Beveiliging niet geconfigureerd.');
 if(valid(req))return res.send(fs.readFileSync(path.join(process.cwd(),'index.html'),'utf8'));
 return res.send(`<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portugal Reisvergelijker</title><style>body{font:17px system-ui;background:#edf3f7;color:#173653;display:grid;place-items:center;min-height:90vh;margin:0}main{background:white;padding:28px;border-radius:20px;width:min(320px,80vw)}input,button{box-sizing:border-box;width:100%;padding:13px;margin-top:12px;font:inherit;border-radius:9px;border:1px solid #bbcbd5}button{background:#1769a0;color:white}</style><main><h2>Portugal Reisvergelijker</h2><p>Voer je toegangscode in.</p>${req.query?.error==='1'?'<p>Onjuiste toegangscode.</p>':''}<form action="/api/login" method="post"><input name="password" type="password" inputmode="numeric" pattern="[0-9]{7}" maxlength="7" required aria-label="Toegangscode"><button>Inloggen</button></form></main></html>`);
};
