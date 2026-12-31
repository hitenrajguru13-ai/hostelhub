/**
 * FILE PURPOSE:
 * This is the main server file for the Hostel Management System backend.
 * It starts the Express server, connects to MongoDB, seeds initial demo data,
 * and sets up all API route endpoints.
 * 
 * CONNECTIONS & ROUTING:
 * - Loaded directly when running the backend (`npm run dev` or `node server.js`).
 * - Imports database config (`config/db.js`) and seed data (`utils/seedData.js`).
 * - Mounts API routes: `/api/auth`, `/api/rooms`, `/api/leaves`, `/api/mess`, `/api/gym`, `/api/users`, `/api/analytics`.
 */

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const seedInitialData = require('./utils/seedData');
const path = require('node:path');
const fs = require('node:fs');

// Load environment variables
dotenv.config();
// Managed hosting supplies its own HTTPS origin; explicit configuration wins.
if(!process.env.FRONTEND_ORIGIN&&process.env.RENDER_EXTERNAL_URL)process.env.FRONTEND_ORIGIN=process.env.RENDER_EXTERNAL_URL;
const {validateProduction,bootstrapOwner}=require('./utils/productionLaunch');
validateProduction();

const app = express();
app.disable('x-powered-by');
if(process.env.NODE_ENV==='production'){
  // Render terminates HTTPS at its reverse proxy. Only trust the immediately adjacent proxy.
  if(process.env.RENDER==='true')app.set('trust proxy',1);
  app.use((req,res,next)=>{res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','strict-origin-when-cross-origin');res.set('X-Frame-Options','DENY');next();});
}

// Seeded demonstration accounts are public fixture credentials. Bind to the
// local host unless the dedicated loopback-published Docker Compose setup opts in.
const bindHost = process.env.HOSTEL_BIND_HOST || '127.0.0.1';
if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_SEED === 'true' &&
    !['127.0.0.1','localhost','::1'].includes(bindHost) &&
    process.env.HOSTEL_LOCAL_COMPOSE_DEMO !== 'true') {
  throw new Error('Seeded demos must bind to loopback. Use the provided loopback-only Docker Compose setup if needed.');
}

// Middlewares
const allowedOrigin = process.env.FRONTEND_ORIGIN;
if (process.env.NODE_ENV === 'production' && !allowedOrigin) {
  throw new Error('FRONTEND_ORIGIN is required in production.');
}
app.use(cors(allowedOrigin ? {origin:allowedOrigin} : {origin:'http://localhost:5173'}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Route Imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const roomRoutes = require('./routes/roomRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const transitRoutes = require('./routes/transitRoutes');
const gymRoutes = require('./routes/gymRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const {requireFeature}=require('./utils/propertyConfig');
const hospitalityRoutes=require('./routes/hospitalityRoutes');
const foodQualityRoutes=require('./routes/foodQualityRoutes');
const facilitiesRoutes=require('./routes/facilitiesRoutes');
const welcomeGuideRoutes=require('./routes/welcomeGuideRoutes');
const liveTransitRoutes=require('./routes/liveTransitRoutes');
const weatherRoutes=require('./routes/weatherRoutes');
const conciergeRoutes=require('./routes/conciergeRoutes');
const noticeRoutes=require('./routes/noticeRoutes');

// API Endpoints: browser and shared caches must not retain account records.
app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');next();});
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', requireFeature('residence'), roomRoutes);
app.use('/api/leaves', requireFeature('residence'), leaveRoutes);
app.use('/api/transit', transitRoutes);
app.use('/api/gym', requireFeature('residence'), gymRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/hospitality',hospitalityRoutes);
app.use('/api/food-quality',requireFeature('foodQuality'),foodQualityRoutes);
app.use('/api/facilities',requireFeature('facilities'),facilitiesRoutes);
app.use('/api/welcome-guide',welcomeGuideRoutes);
app.use('/api/transit-live',liveTransitRoutes);
app.use('/api/weather',weatherRoutes);
app.use('/api/concierge',conciergeRoutes);
app.use('/api/notices',noticeRoutes);
const { getRegion, localDate } = require('./utils/hostelRegion');
const verifyInstallationRegion = require('./utils/verifyInstallationRegion');
const { verifyToken } = require('./middleware/auth');
app.get('/api/public-config', (req,res)=>{const config=getRegion();res.json({propertyLabel:config.propertyLabel,registrationEnabled:config.demo});});
app.get('/api/settings', verifyToken, (req,res)=>{
  const config=getRegion();
  const {region,country,currency,locale,timezone,district,hostelName,demo,gymRates,propertyType,propertyLabel,features}=config;
  res.json({region,country,currency,locale,timezone,district,hostelName,demo,gymRates,propertyType,propertyLabel,features,localDate:localDate(new Date(),config)});
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  if(require('mongoose').connection.readyState!==1)return res.status(503).json({status:'unavailable'});
  res.status(200).json({
    status: 'online',
    service: 'HostelHub hospitality operations API',
    timestamp: new Date().toISOString(),
  });
});

const webDir=path.resolve(__dirname,'../frontend/dist');
app.use('/api', (req,res)=>res.status(404).json({message:'API route not found'}));
if(fs.existsSync(path.join(webDir,'index.html'))) {
  app.use(express.static(webDir));
  app.get('*',(req,res)=>res.sendFile(path.join(webDir,'index.html')));
} else {
  app.get('/', (req,res)=>res.json({message:'HostelHub API available. Run npm start from the project root to build and serve the interface.'}));
}
const PORT = process.env.PORT || 5001;

const startServer = async () => {
  const isConnected = await connectDB();
  if (!isConnected) {
    console.error('[Server] Database unavailable; refusing to start.');
    process.exitCode = 1;
    return;
  }
  await verifyInstallationRegion(getRegion());
  if(process.env.NODE_ENV==='production'){const result=await bootstrapOwner(require('./models/User'));if(result.status==='created')console.log('[Server] Initial owner account created. Remove bootstrap secrets from the hosting environment.');}
  await require('./models/HospitalityRoom').init();
  await require('./models/ConciergeContact').init();
  await require('./models/ArrivalCardConfig').init();
  await require('./models/PropertyNotice').init();
  if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_SEED === 'true') {
    await seedInitialData();
  }

  app.listen(PORT, bindHost, () => {
    console.log(`[Server] Hostel Management System API running on http://localhost:${PORT}`);
  });
};

startServer().catch(error=>{console.error('[Server]',error.message);require('mongoose').disconnect().finally(()=>{process.exitCode=1;});});
