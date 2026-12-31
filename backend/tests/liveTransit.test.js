const {test}=require('node:test');
const assert=require('node:assert/strict');
const {transit_realtime}=require('gtfs-realtime-bindings');
const {TTC_SOURCE, supportsTtc, decodePositions, publicSnapshot,createTtcClient}=require('../utils/liveTransit');
const now=Date.UTC(2026,11,26,15,0,0),sec=Math.floor(now/1000);
const cfg={region:'CA',district:'Toronto'};
function entity(id,timestamp=sec-20,routeId='52',lat=43.75,lon=-79.42){
 return {id:'entity-'+id,vehicle:{vehicle:{id},trip:{routeId},position:{latitude:lat,longitude:lon},...(timestamp===null?{}:{timestamp})}};
}
function feed(entities,timestamp=sec,incrementality=0){
 return transit_realtime.FeedMessage.encode({header:{gtfsRealtimeVersion:'2.0',incrementality,timestamp},entity:entities}).finish();
}
const binary=(payload)=>new Response(payload,{status:200,headers:{'Content-Type':'application/x-google-protobuf'}});

test('regional scope matches configured Toronto only, not all Canadian or Indian districts',()=>{
 assert.equal(supportsTtc(cfg),true);
 assert.equal(supportsTtc({region:'CA',district:'Scarborough, Toronto'}),true);
 assert.equal(supportsTtc({region:'CA',district:'City of Toronto, Ontario'}),true);
 for(const district of ['Not configured','Ottawa','York Region','Toronto East Fake','Vancouver','Ahmedabad'])assert.equal(supportsTtc({region:'CA',district}),false);
 assert.equal(supportsTtc({region:'IN',district:'Toronto'}),false);
});
test('decode deduplicates IDs, keeps newest real position, requires known coordinates and route ID',()=>{
 const bytes=feed([entity('a',sec-20),entity('a',sec-10,'52',43.71,-79.41),entity('b',sec-2,'52',0,0),entity('c',sec-2,'',43.1,-79.1),entity('d',null)]);
 const parsed=decodePositions(bytes);
 assert.equal(parsed.vehicles.length,2);
 assert.equal(parsed.vehicles[0].vehicleId,'a');
 assert.equal(parsed.vehicles[0].measuredAt,(sec-10)*1000);
 assert.equal(parsed.vehicles[1].measuredAt,null);
 assert.equal(parsed.vehicles[0].bearing,null);
});
test('differential or missing timestamp feed rejected',()=>{
 assert.throws(()=>decodePositions(feed([],sec,1)),/Differential/);
 const bytes=transit_realtime.FeedMessage.encode({header:{gtfsRealtimeVersion:'2.0'},entity:[]}).finish();
 assert.throws(()=>decodePositions(bytes),/timestamp unavailable/);
});
test('freshness requires current feed and vehicle time and filters unknown, very old, or future reports',()=>{
 const parsed=decodePositions(feed([entity('recent',sec-20),entity('stale',sec-91),entity('old',sec-601),entity('future',sec+60),entity('missing',null)]));
 const view=publicSnapshot(parsed,now);
 assert.equal(view.status,'live');
 assert.equal(view.vehicles.length,2);assert.equal(view.freshCount,1);
 assert.equal(view.vehicles.find(v=>v.vehicleId==='stale').fresh,false);
 assert.equal(view.vehicles[0].measuredAt,new Date((sec-20)*1000).toISOString());
 assert.equal(publicSnapshot(parsed,now+100000).status,'stale');
 assert.equal(publicSnapshot(parsed,now+610000).status,'unavailable');
});
test('an old feed header cannot yield a live vehicle marker; an empty fresh feed is explicitly empty',()=>{
 assert.equal(publicSnapshot(decodePositions(feed([entity('a',sec-20)],sec-100)),now).status,'stale');
 assert.equal(publicSnapshot(decodePositions(feed([])),now).status,'empty');
});
test('unsupported location does not call agency endpoint',async()=>{
 let calls=0;
 const client=createTtcClient({fetchImpl:async()=>{calls++;throw Error('must not fetch');},now:()=>now});
 const result=await client.get({region:'IN',district:'Ahmedabad'});
 assert.equal(result.status,'unsupported');assert.equal(calls,0);assert.equal(result.source,null);
});
test('fixed endpoint, one shared in-flight request, 30-second cache; unsupported never receives cached Toronto positions',async()=>{
 let calls=0,t=now;
 const client=createTtcClient({fetchImpl:async(url,opts)=>{
   calls++;assert.equal(url,TTC_SOURCE.endpoint);assert.equal(opts.redirect,'error');assert.equal(opts.headers.Accept,'application/x-google-protobuf');
   return binary(feed([entity('a',Math.floor(t/1000)-5)],Math.floor(t/1000)));
 },now:()=>t});
 const [first,second]=await Promise.all([client.get(cfg),client.get(cfg)]);
 assert.equal(calls,1);assert.equal(first.status,'live');assert.deepEqual(first,second);
 t+=29000;await client.get(cfg);assert.equal(calls,1);
 t+=1000;await client.get(cfg);assert.equal(calls,2);
 const fallback=await client.get({region:'CA',district:'Ottawa'});assert.equal(fallback.status,'unsupported');assert.deepEqual(fallback.vehicles,[]);assert.equal(calls,2);
});
test('upstream failure immediately labels cache stale and throttles retries; expired stale cache unavailable',async()=>{
 let calls=0,t=now;
 const client=createTtcClient({fetchImpl:async()=>{calls++;if(calls===1)return binary(feed([entity('a',sec-5)]));throw Error('network error');},now:()=>t});
 assert.equal((await client.get(cfg)).status,'live');
 t+=30000;const failed=await client.get(cfg);assert.equal(failed.status,'stale');assert.equal(failed.vehicles[0].fresh,false);
 await client.get(cfg);assert.equal(calls,2);
 t+=610000;assert.equal((await client.get(cfg)).status,'unavailable');
});
test('reject HTML response or oversized content instead of showing false results',async()=>{
 const html=createTtcClient({fetchImpl:async()=>new Response('<html>error</html>',{headers:{'content-type':'text/html'}}),now:()=>now});
 assert.equal((await html.get(cfg)).status,'unavailable');
 const oversize=createTtcClient({fetchImpl:async()=>new Response(new Uint8Array(2000001),{headers:{'content-type':'application/x-google-protobuf'}}),now:()=>now});
 assert.equal((await oversize.get(cfg)).status,'unavailable');
});
