const {equal,configured,cookie}=require('../lib/auth');
const attempts=new Map();
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST')return res.status(405).end();
 if(!configured())return res.status(503).send('Beveiliging niet geconfigureerd.');
 const now=Date.now(); for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
 const ip=String(req.headers['x-vercel-forwarded-for'] || 'unknown');
 const entry=attempts.get(ip)||{count:0,until:now+900000};
 if(entry.count>=5){res.setHeader('Retry-After','900');return res.status(429).send('Te veel pogingen. Probeer over 15 minuten opnieuw.');}
 entry.count++;attempts.set(ip,entry);
 const body=typeof req.body==='string'?Object.fromEntries(new URLSearchParams(req.body)):req.body;
 if(!/^\d{7}$/.test(String(body?.password||''))||!equal(body.password,process.env.APP_PASSWORD))return res.redirect(303,'/?error=1');
 attempts.delete(ip);res.setHeader('Set-Cookie',cookie());return res.redirect(303,'/');
};
