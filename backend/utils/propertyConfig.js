const TYPES={hostel:'Hostel',hotel:'Hotel',residence:'Student residence'};
function feature(env,name,fallback=true){
 const value=env[name];
 if(value===undefined||value==='')return fallback;
 if(value==='true')return true;
 if(value==='false')return false;
 throw Error(name+' must be true or false.');
}
function propertyConfig(env=process.env){
 const propertyType=String(env.HOSTEL_TYPE||'hostel').toLowerCase();
 if(!Object.hasOwn(TYPES,propertyType))throw Error('HOSTEL_TYPE must be hostel, hotel, or residence.');
 return {propertyType,propertyLabel:TYPES[propertyType],features:{residence:propertyType!=='hotel',foodQuality:feature(env,'HOSTEL_FEATURE_FOOD_QUALITY'),facilities:feature(env,'HOSTEL_FEATURE_FACILITIES')}};
}
function requireFeature(name){
 return(req,res,next)=>propertyConfig().features[name]?next():res.status(404).json({message:'This feature is not enabled for this property.'});
}
module.exports={propertyConfig,requireFeature,TYPES};
