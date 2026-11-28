const db = require('../data/tolls-2026.json');

module.exports = async function(req,res) {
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

const tollSections = (p.extras?.tollways?.values || [])
  .filter(v => v[2] === 1)
  .map(v => ({
    start: coords[v[0]],
    end: coords[v[1]]
  }));

return res.json({
  distanceKm: p.summary.distance / 1000,
  tollSections,
  tollways: p.extras?.tollways?.summary
});
    
    return res.json({
      status:'unverified-route',
      total:null,
      year:db.year,
      summary:p.summary,
      tollways:p.extras?.tollways??null,
      steps:p.segments.flatMap(s=>s.steps.map(t=>({
        name:t.name,
        instruction:t.instruction,
        distance:t.distance,
        start:coords[t.way_points[0]],
        end:coords[t.way_points[1]]
      }))),
      note:'Route matching not implemented; no automatic toll quote.'
    });

  }catch{
    return res.status(502).json({
      error:'Route unavailable'
    });
  }
};
