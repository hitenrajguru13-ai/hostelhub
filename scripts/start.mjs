import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const backend=path.join(root,'backend'),frontend=path.join(root,'frontend');
const npmCli=process.env.npm_execpath;
if(!npmCli) throw Error('Run this from the project directory using npm start.');
const npm=(args,cwd)=>{
  const result=spawnSync(process.execPath,[npmCli,...args],{cwd,stdio:'inherit',env:process.env});
  if(result.error||result.status!==0) throw Error('Dependency setup or frontend build failed.');
};
const setup=(cwd,probe)=>{
  if(!existsSync(path.join(cwd,'node_modules',probe,'package.json')))npm(['install','--no-audit','--no-fund','--ignore-scripts'],cwd);
};
let database,child;
async function finish(code=0){
  if(child&&!child.killed)child.kill();
  if(database)await database.stop();
  process.exitCode=code;
}
try {
  const regionalArg=process.argv.slice(2).find(s=>s.startsWith('--region='));
  const propertyArg=process.argv.slice(2).find(s=>s.startsWith('--property='));
  const property=propertyArg?.split('=')[1]?.toLowerCase();
  if(property&&!['hostel','hotel','residence'].includes(property))throw Error('Use --property=hostel, --property=hotel or --property=residence.');
  const region=regionalArg?.split('=')[1]?.toUpperCase();
  if(region&&!['IN','CA'].includes(region))throw Error('Use --region=IN or --region=CA.');
  if(existsSync(path.join(backend,'.env')))process.loadEnvFile(path.join(backend,'.env'));
  const demo=!process.env.MONGO_URI;
  if(!demo&&(regionalArg||propertyArg))throw Error('For a persistent database, configure HOSTEL_REGION and HOSTEL_TYPE in backend/.env; do not switch them using launch flags.');
  if(demo&&process.env.NODE_ENV==='production')throw Error('Production mode requires a durable MONGO_URI.');
  setup(backend,'express');setup(backend,'gtfs-realtime-bindings');setup(frontend,'vite');
  if(demo){
    setup(root,'mongodb-memory-server');
    const {MongoMemoryServer}=await import('mongodb-memory-server');
    console.log('\nStarting isolated, temporary demo MongoDB. First launch may download MongoDB.');
    database=await MongoMemoryServer.create({instance:{dbName:'hostelhub_demo'}});
    process.env.MONGO_URI=database.getUri();
    process.env.NODE_ENV='development';
    process.env.ENABLE_DEMO_SEED='true';
    process.env.HOSTEL_REGION=region||process.env.HOSTEL_REGION||'CA';
    process.env.HOSTEL_TYPE=property||process.env.HOSTEL_TYPE||'hostel';
    console.log('Local demo database is temporary. Changes are cleared when the program stops.');
  }else{
    process.env.ENABLE_DEMO_SEED='false';
  }
  console.log('\nBuilding the interface...');
  npm(['run','build'],frontend);
  const port=process.env.PORT||5001;
  process.env.HOSTEL_BIND_HOST=process.env.HOSTEL_BIND_HOST||'127.0.0.1';
  if(demo)process.env.HOSTEL_BIND_HOST='127.0.0.1';
  process.env.FRONTEND_ORIGIN=process.env.FRONTEND_ORIGIN||'http://localhost:'+port;
  child=spawn(process.execPath,['server.js'],{cwd:backend,env:process.env,stdio:'inherit'});
  console.log('\nOpen http://localhost:'+port+' when the server says it is running.');
  if(demo)console.log('Sample accounts: admin@local-demo.invalid / admin123, aarav@local-demo.invalid / student123. Fictional data only.');
  process.once('SIGINT',()=>finish());process.once('SIGTERM',()=>finish());
  child.once('exit',async code=>{child=null;await finish(code??0);});
  child.once('error',async err=>{console.error(err.message);await finish(1);});
} catch(err){
  console.error('HostelHub could not start: '+err.message);
  console.error('For persistent data, configure a MongoDB connection in backend/.env. If the temporary MongoDB download fails, use the included Docker Compose setup instead.');
  await finish(1);
}
