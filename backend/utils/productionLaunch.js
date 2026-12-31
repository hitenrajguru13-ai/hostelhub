// Production guard and one-time owner provisioning. Never creates public/demo accounts.
const crypto=require('node:crypto');
function validateProduction(env=process.env){
 if(env.NODE_ENV!=='production')return;
 if(env.ENABLE_DEMO_SEED==='true'||env.HOSTEL_LOCAL_COMPOSE_DEMO==='true')throw Error('Seeded accounts are disabled in production.');
 if(!/^mongodb(?:\+srv)?:\/\//.test(env.MONGO_URI||''))throw Error('Production requires a separately provisioned MONGO_URI.');
 if(Buffer.byteLength(env.JWT_SECRET||'')<32)throw Error('Production requires a random JWT_SECRET of at least 32 bytes.');
 const origin=env.FRONTEND_ORIGIN;
 let url;try{url=new URL(origin)}catch{throw Error('Production FRONTEND_ORIGIN must be a valid HTTPS origin.');}
 if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password)throw Error('Production FRONTEND_ORIGIN must be a valid HTTPS origin.');
}
function normalizeAccount({name,email,password,role='student'}={}){
 const userName=typeof name==='string'?name.trim():'';
 const cleanEmail=typeof email==='string'?email.trim().toLowerCase():'';
 if(!userName||userName.length>120||!/^\S+@\S+\.\S+$/.test(cleanEmail)||cleanEmail.length>254)throw Error('Provide a name and valid email address.');
 if(typeof password!=='string'||password.length<14||Buffer.byteLength(password)>72||/^[a-z]+$|^\d+$/i.test(password)||/^(?:admin123|student123|preview123)$/i.test(password))throw Error('Use a strong password of 14 or more characters (at most 72 UTF-8 bytes).');
 if(!['admin','student','mess_staff','gym_staff'].includes(role))throw Error('Unsupported account role.');
 return {name:userName,email:cleanEmail,password,role,studentId:'HH-'+crypto.randomBytes(8).toString('hex').toUpperCase(),status:'active'};
}
async function bootstrapOwner(User,env=process.env){
 if(env.NODE_ENV!=='production')return {status:'skipped'};
 const ownerEmail=env.BOOTSTRAP_ADMIN_EMAIL,ownerPassword=env.BOOTSTRAP_ADMIN_PASSWORD;
 if(!ownerEmail&&!ownerPassword)return {status:'skipped'};
 if(!ownerEmail||!ownerPassword)throw Error('Provide both owner bootstrap secrets, or remove both.');
 const input=normalizeAccount({name:env.BOOTSTRAP_ADMIN_NAME||'Property owner',email:ownerEmail,password:ownerPassword,role:'admin'});
 await User.init();
 const existing=await User.findOne({email:input.email}).select('role status');
 if(existing){if(existing.role!=='admin'||existing.status!=='active')throw Error('The bootstrap email is already assigned to a different/inactive role.');return {status:'exists'};}
 if(await User.exists({role:'admin'}))throw Error('An administrator already exists; refusing to bootstrap a second one.');
 await User.create(input);
 return {status:'created'};
}
// A bounded in-process guard for a single-instance review deployment. It does not
// replace a distributed rate limiter or production security review.
function makeLoginGuard({now=Date.now,maxPerIp=12,windowMs=60000,maxEntries=10000}={}){
 const attempts=new Map();
 return(req,res,next)=>{
  const stamp=now();
  if(attempts.size>=maxEntries){for(const [key,value] of attempts)if(stamp-value.at>=windowMs)attempts.delete(key);}
  const key=req.ip||req.socket?.remoteAddress||'unknown';
  const row=attempts.get(key);
  if(row&&stamp-row.at<windowMs){
   if(row.count>=maxPerIp){res.set('Retry-After',String(Math.max(1,Math.ceil((windowMs-(stamp-row.at))/1000))));return res.status(429).json({message:'Too many sign-in requests. Try again shortly.'});}
   row.count+=1;
  }else{
   if(attempts.size>=maxEntries&&!attempts.has(key))return res.status(503).json({message:'Sign-in is temporarily busy. Try again shortly.'});
   attempts.set(key,{at:stamp,count:1});
  }
  next();
 };
}
module.exports={validateProduction,normalizeAccount,bootstrapOwner,makeLoginGuard};
