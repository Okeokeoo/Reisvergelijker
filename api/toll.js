const db = require('../data/tolls-2026.json');

module.exports = async function(req,res) {
    if (!require('../lib/auth').guard(req,res)) return;
  if(req.method !== 'GET') return res.status(405).end();

  const cls = Number(req.query.class || 1);

  if(![1,2,3,4].includes(cls))
    return res.status(400).json({error:'Invalid class'});

  if(typeof req.query.segments === 'string') {
    const ids = req.query.segments.split(',');
    const rows = ids.map(id=>db.segments.find(r=>r[0]===id));

    if(rows.some(r=>!r))
      return res.status(400).json({error:'Unknown segment'});

    return res.json({
      status:'manual-segments',
      year:db.year,
      total:rows.reduce((s,r)=>s+r[3+cls],0)/100,
      segments:ids,
      routeVerified:false
    });
  }

  const parse=v=>{
    if(typeof v!=='string')return null;
    const p=v.split(',').map(Number);
    return p.length===2&&p.every(Number.isFinite)&&p[0]>=-10&&p[0]<=-6&&p[1]>=36&&p[1]<=43?p:null
  };

  const a=parse(req.query.a), b=parse(req.query.b);

  if(!a||!b)
    return res.status(400).json({error:'Invalid coordinates'});

  const key=process.env.Reisvergelijker;

  if(!key)
    return res.status(503).json({error:'Missing configuration'});

  try {
    const r=await fetch(
      'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson',
      {
        method:'POST',
        headers:{
          Authorization:key,
          'Content-Type':'application/json'
        },
        body:JSON.stringify({
          coordinates:[a,b],
          extra_info:['tollways'],
          instructions:true
        }),
        signal:AbortSignal.timeout(9000)
      }
    );

    if(!r.ok)
      return res.status(502).json({
        error:'ORS request failed',
        upstreamStatus:r.status
      });

    const f=(await r.json()).features?.[0];

    if(!f)throw Error('Missing route');

    const p=f.properties;
    const coords=f.geometry.coordinates;

    const extra = p.extras?.tollways;
    const tollSections = (extra?.values || []).filter(v => v[2] === 1).map(v => ({start:coords[v[0]],end:coords[v[1]]}));
    const base = {year:db.year,distanceKm:p.summary.distance/1000,tollSections,tollways:extra?.summary};
    const near = (a,b) => Math.hypot((a[0]-b[0])*85,(a[1]-b[1])*111) < 0.3;
    const anchors = db.testAnchors || {};
    const identify = point => Object.keys(anchors).find(k=>anchors[k].some(anchor=>near(point,anchor)));
    if (tollSections.length === 1 && extra?.values?.every(v=>v[2]===0||v[2]===1)) {
      const from=identify(tollSections[0].start), to=identify(tollSections[0].end);
      const chain=db.segments.filter(r=>r[0]!=='5');
      const nodes=[chain[0][1],...chain.map(r=>r[2])];
      const i=nodes.indexOf(from==='Fatima'?'Fátima':from), j=nodes.indexOf(to==='Fatima'?'Fátima':to);
      if(i>=0 && j>=0 && i!==j) {
        const rows=chain.slice(Math.min(i,j),Math.max(i,j));
        const km=rows.reduce((s,r)=>s+r[3],0);
        const actual=extra.summary?.find(r=>r.value===1)?.distance/1000;
        if(Number.isFinite(actual)&&Math.abs(actual-km)<=db.candidateDistanceToleranceKm) return res.json({...base,status:'candidate-a1',total:null,candidateTotal:rows.reduce((s,r)=>s+r[3+cls],0)/100,segments:(i<j?rows:[...rows].reverse()).map(r=>r[0]),tariffDistanceKm:km,tollDistanceKm:actual,distanceDifferenceKm:Number(Math.abs(actual-km).toFixed(3)),from,to,routeVerified:false,note:'Candidate only; verify tariff endpoints and route against official data.'});
      }
    }
    return res.json({...base,status:'unverified-route',total:null,routeVerified:false});

  }catch{
    return res.status(502).json({
      error:'Route unavailable'
    });
  }
};
