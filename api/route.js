module.exports = async function(req,res){
   if (!require('../lib/auth').guard(req,res)) return;
 if(req.method!=='GET') return res.status(405).end();
 const parse=v=>{if(typeof v!=='string')return null;const p=v.split(',').map(Number);return p.length===2&&p.every(Number.isFinite)&&p[0]>=-10&&p[0]<=-6&&p[1]>=36&&p[1]<=43?p:null};
 const a=parse(req.query.a),b=parse(req.query.b),key=process.env.Reisvergelijker;
 if(!a||!b)return res.status(400).json({error:'Invalid coordinates'});
 if(!key)return res.status(503).json({error:'Route service not configured'});
 try{const r=await fetch('https://api.heigit.org/openrouteservice/v2/directions/driving-car',{method:'POST',headers:{Authorization:key,'Content-Type':'application/json'},body:JSON.stringify({coordinates:[a,b]}),signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('upstream');const d=await r.json(),s=d.routes?.[0]?.summary;if(!s||!Number.isFinite(s.distance)||!Number.isFinite(s.duration))throw Error('invalid');res.setHeader('Cache-Control','s-maxage=900, stale-while-revalidate=60');return res.status(200).json({km:Math.round(s.distance/100)/10,minutes:Math.round(s.duration/60)});}catch{return res.status(502).json({error:'Route unavailable'});}
};
