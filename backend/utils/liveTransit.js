const {transit_realtime}=require('gtfs-realtime-bindings');
const TTC_SOURCE=Object.freeze({
  name:'Toronto Transit Commission — Surface Vehicle Positions',
  endpoint:'https://bustime.ttc.ca/gtfsrt/vehicles',
  dataset:'https://open.toronto.ca/dataset/ttc-bustime-real-time-next-vehicle-arrival-nvas/',
  licence:'https://open.toronto.ca/open-data-licence/',
  attribution:'Contains information licensed under the Open Government Licence – Toronto.',
  planner:'https://www.ttc.ca/trip-planner'
});
const REFRESH_MS=30000, FRESH_MS=90000, MAX_AGE_MS=600000, MAX_RESPONSE_BYTES=2000000;
const own=(obj,key)=>obj!=null&&Object.hasOwn(obj,key);
const cleanId=value=>typeof value==='string'&&value.trim().length>0&&value.length<=80?value.trim():null;
// TTC's published dataset is for surface vehicles only. District matching is deliberately
// narrow; selecting Canada is not authorization to show Toronto's feed for every city.
function supportsTtc(config={}){
  if(config.region!=='CA'||typeof config.district!=='string')return false;
  const district=config.district.trim().toLowerCase().replace(/\s+/g,' ');
  return /^(?:city of )?toronto(?:,? (?:on|ontario))?$/.test(district)||
    /^(?:scarborough|north york|etobicoke|east york|york)(?:,? toronto)?(?:,? (?:on|ontario))?$/.test(district);
}
function millis(value){
  if(value==null)return null;
  const seconds=Number(value.toString());
  if(!Number.isSafeInteger(seconds)||seconds<=0||seconds>8640000000000)return null;
  return seconds*1000;
}
function freshAt(timestamp,now){
  return timestamp!=null&&timestamp<=now+30000&&now-timestamp<=FRESH_MS;
}
function decodePositions(bytes){
  const feed=transit_realtime.FeedMessage.decode(bytes);
  if(!feed.header||!['1.0','2.0'].includes(feed.header.gtfsRealtimeVersion))throw Error('Unexpected GTFS-Realtime header.');
  if(feed.header.incrementality!==0)throw Error('Differential feeds are not supported.');
  const timestamp=own(feed.header,'timestamp')?millis(feed.header.timestamp):null;
  if(timestamp===null)throw Error('Feed timestamp unavailable.');
  const byId=new Map();
  for(const entity of feed.entity||[]){
    if(entity.isDeleted||!entity.vehicle)continue;
    const v=entity.vehicle, p=v.position;
    if(!p||!own(p,'latitude')||!own(p,'longitude')||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||
      p.latitude< -90||p.latitude>90||p.longitude< -180||p.longitude>180||(p.latitude===0&&p.longitude===0))continue;
    const vehicleId=cleanId(v.vehicle?.id),routeId=cleanId(v.trip?.routeId);
    if(!vehicleId||!routeId)continue;
    const measuredAt=own(v,'timestamp')?millis(v.timestamp):null;
    const row={
      vehicleId,routeId,latitude:p.latitude,longitude:p.longitude,
      measuredAt,stopId:cleanId(v.stopId),
      bearing:own(p,'bearing')&&Number.isFinite(p.bearing)&&p.bearing>=0&&p.bearing<=360?p.bearing:null
    };
    const prior=byId.get(vehicleId);
    if(!prior||(row.measuredAt??0)>(prior.measuredAt??0))byId.set(vehicleId,row);
  }
  return {timestamp,vehicles:[...byId.values()]};
}
async function readBounded(response){
  if(!response.body)throw Error('Vehicle feed is empty.');
  if(Number(response.headers.get('content-length'))>MAX_RESPONSE_BYTES)throw Error('Vehicle feed is too large.');
  const reader=response.body.getReader();
  let bytes=0;const chunks=[];
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>MAX_RESPONSE_BYTES)throw Error('Vehicle feed is too large.');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
}
function publicSnapshot(snapshot,now,fetchError=false){
  const base={source:TTC_SOURCE,refreshSeconds:REFRESH_MS/1000,freshnessSeconds:FRESH_MS/1000,checkedAt:new Date(now).toISOString()};
  if(!snapshot||snapshot.timestamp>now+30000||now-snapshot.timestamp>MAX_AGE_MS){
    return {...base,status:'unavailable',feedTimestamp:null,vehicles:[],freshCount:0,message:'Vehicle positions are not available right now. Check the official trip planner.'};
  }
  const headerFresh=freshAt(snapshot.timestamp,now);
  // Omit positions older than our stale retention window or with no measurement timestamp;
  // never infer an individual vehicle's freshness from an updated feed header.
  const vehicles=snapshot.vehicles.filter(v=>v.measuredAt!=null&&v.measuredAt<=now+30000&&now-v.measuredAt<=MAX_AGE_MS)
    .map(v=>({...v,measuredAt:new Date(v.measuredAt).toISOString(),fresh:!fetchError&&headerFresh&&freshAt(v.measuredAt,now)}));
  const freshCount=vehicles.filter(v=>v.fresh).length;
  const status=freshCount?'live':vehicles.length?'stale':headerFresh&&!fetchError?'empty':'unavailable';
  return {...base,status,feedTimestamp:new Date(snapshot.timestamp).toISOString(),vehicles,freshCount,
    message:status==='live'?'Agency-reported positions; some vehicles may be delayed or absent.':status==='stale'?'Last reported positions only — not live. Check the official trip planner.':status==='empty'?'The latest feed has no usable vehicle positions.':'Vehicle positions are unavailable. Check the official trip planner.'};
}
function createTtcClient({fetchImpl=fetch,now=Date.now}={}){
  let snapshot=null,inflight=null,lastAttempt=-Infinity,failed=false;
  const refresh=async()=>{
    lastAttempt=now();
    try{
      const response=await fetchImpl(TTC_SOURCE.endpoint,{headers:{Accept:'application/x-google-protobuf'},redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error('TTC responded '+response.status);
      const type=response.headers.get('content-type')||'';
      if(!/protobuf|octet-stream/i.test(type))throw Error('Unexpected TTC feed content type.');
      const parsed=decodePositions(await readBounded(response));
      // Reject a significantly future-dated header, and do not replace newer cached data with an older feed.
      if(parsed.timestamp>now()+30000||snapshot&&parsed.timestamp<snapshot.timestamp)throw Error('Feed timestamp out of order.');
      snapshot=parsed;
      failed=false;
    }catch(err){failed=true;console.warn('[Live transit] Agency feed refresh failed:',err.message);}
  };
  return {
    async get(config){
      if(!supportsTtc(config))return {status:'unsupported',source:null,vehicles:[],freshCount:0,feedTimestamp:null,checkedAt:new Date(now()).toISOString(),message:'No verified live vehicle feed is connected for this district. Use the official transit operator links below.'};
      if(!inflight&&now()-lastAttempt>=REFRESH_MS){inflight=refresh().finally(()=>{inflight=null;});}
      if(inflight)await inflight;
      return publicSnapshot(snapshot,now(),failed);
    }
  };
}
module.exports={TTC_SOURCE,REFRESH_MS,FRESH_MS,MAX_AGE_MS,supportsTtc,decodePositions,freshAt,publicSnapshot,createTtcClient};
