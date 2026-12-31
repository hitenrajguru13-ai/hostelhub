// A single deployment/database belongs to one hostel. Do not reinterpret existing
// monetary or day-indexed records if an operator edits the regional settings.
const InstallationRegion=require('../models/InstallationRegion');
const User=require('../models/User');
const Room=require('../models/Room');
const MessAttendance=require('../models/MessAttendance');
const MessOptOut=require('../models/MessOptOut');
const MessMenu=require('../models/MessMenu');
const KitchenMealLog=require('../models/KitchenMealLog');
const GymMembership=require('../models/GymMembership');
const Leave=require('../models/Leave');
const TransitService=require('../models/TransitService');
const HospitalityRoom=require('../models/HospitalityRoom');
const ServiceRequest=require('../models/ServiceRequest');
const FoodQualityCheck=require('../models/FoodQualityCheck');
const FoodQualityWaste=require('../models/FoodQualityWaste');
const Facility=require('../models/Facility');
const ActivitySession=require('../models/ActivitySession');
const GuideEntry=require('../models/GuideEntry');
const ConciergeContact=require('../models/ConciergeContact');
const ArrivalCardConfig=require('../models/ArrivalCardConfig');
const PropertyNotice=require('../models/PropertyNotice');
async function verifyInstallationRegion(config){
  const existing=await InstallationRegion.findOne({key:'installation'});
  const identity={region:config.region,currency:config.currency,timezone:config.timezone,propertyType:config.propertyType||'hostel'};
  if(existing){
    if(Object.keys(identity).some(k=>(k==='propertyType'?(existing[k]||'hostel'):existing[k])!==identity[k])) throw Error('This database has a different region, currency, timezone or property type. Use a fresh database or perform a reviewed data migration.');
    return;
  }
  const counts=await Promise.all([User,Room,MessAttendance,MessOptOut,MessMenu,KitchenMealLog,GymMembership,Leave,TransitService,HospitalityRoom,ServiceRequest,FoodQualityCheck,FoodQualityWaste,Facility,ActivitySession,GuideEntry,ConciergeContact,ArrivalCardConfig,PropertyNotice].map(model=>model.estimatedDocumentCount()));
  if(counts.some(n=>n>0)&&(config.region!=='LEGACY'||config.timezone!=='UTC'||config.currency!=='INR'||identity.propertyType!=='hostel'))throw Error('Existing legacy records need a reviewed migration before changing their region, currency or timezone.');
  await InstallationRegion.create({key:'installation',...identity});
}
module.exports=verifyInstallationRegion;
