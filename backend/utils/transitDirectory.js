const MODES=['Bus','Metro / Subway','Rail','Tram / Light rail','Ferry','Other public transit'];
function validHttps(value){
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!!url.hostname;}catch{return false;}
}
function normalizeTransit(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Enter a public transit service.');
 const take=(key,max,required=false)=>{
   const v=input[key]??'';
   if(typeof v!=='string')throw Error(key+' must be text.');
   const text=v.trim();
   if((required&&!text)||text.length>max)throw Error('Check '+key+' length.');
   return text;
 };
 const provider=take('provider',100,true),district=take('district',100,true),mode=take('mode',40,true),plannerUrl=take('plannerUrl',500,true);
 if(!MODES.includes(mode))throw Error('Select a supported transport mode.');
 if(!validHttps(plannerUrl))throw Error('Enter an HTTPS public transit operator link without credentials.');
 return {provider,district,mode,plannerUrl,stopName:take('stopName',120),routeNumbers:take('routeNumbers',120),stopCode:take('stopCode',45),accessNotes:take('accessNotes',500)};
}
function demoServices(config){
 const ca=[
 {provider:'Toronto Transit Commission (TTC)',district:'Toronto',mode:'Bus',plannerUrl:'https://www.ttc.ca/trip-planner',accessNotes:'Plan bus journeys on the operator website. Check service alerts before leaving.'},
 {provider:'Toronto Transit Commission (TTC)',district:'Toronto',mode:'Metro / Subway',plannerUrl:'https://www.ttc.ca/trip-planner',accessNotes:'Use the trip planner for current subway routes and station information.'},
 {provider:'GO Transit',district:'Greater Toronto and Hamilton Area',mode:'Rail',plannerUrl:'https://www.gotransit.com/en',accessNotes:'Regional rail and bus services. Check current departure and fare information on the provider site.'}
 ];
 const ind=[
 {provider:'Ahmedabad Municipal Transport Service (AMTS)',district:'Ahmedabad',mode:'Bus',plannerUrl:'https://amdavadone.in/amts/plan-journey',accessNotes:'Municipal bus journey planner. Check current routes on the provider site.'},
 {provider:'Gujarat Metro Rail Corporation (GMRC)',district:'Ahmedabad / Gandhinagar',mode:'Metro / Subway',plannerUrl:'https://www.gujaratmetrorail.com/ahmedabad/',accessNotes:'Official metro map, routes and fares. Verify current service before departure.'}
 ];
 // These are public operator examples for the sample city, not verified nearby stops for a property.
 return (config.region==='CA'?ca:ind).map(x=>({...normalizeTransit(x),isExample:true,active:true}));
}
module.exports={MODES,normalizeTransit,validHttps,demoServices};
