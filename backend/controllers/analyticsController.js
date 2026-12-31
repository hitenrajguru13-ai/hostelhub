/**
 * FILE PURPOSE:
 * Controller logic for Dashboard Analytics & Food Wastage Reports.
 * Computes high-level counts (users, occupancy rates, pending leaves, mess scans) and food waste reduction stats.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/analyticsRoutes.js`.
 */

const User = require('../models/User');
const Room = require('../models/Room');
const Leave = require('../models/Leave');
const MessAttendance = require('../models/MessAttendance');
const MessOptOut = require('../models/MessOptOut');
const GymMembership = require('../models/GymMembership');
const KitchenMealLog = require('../models/KitchenMealLog');
const TransitService=require('../models/TransitService');
const HospitalityRoom=require('../models/HospitalityRoom');
const ServiceRequest=require('../models/ServiceRequest');
const { getRegion, localDate } = require('../utils/hostelRegion');
const { dailyMetrics, validateKitchenLog } = require('../utils/mealMetrics');

const getDashboardStats = async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student',status:'active' });
    const totalRooms = await Room.countDocuments();
    const rooms = await Room.find();
    let totalCapacity = 0;
    let occupiedBeds = 0;
    rooms.forEach((r) => {
      totalCapacity += r.capacity;
      occupiedBeds += r.occupants ? r.occupants.length : 0;
    });

    const pendingLeaves = await Leave.countDocuments({ status: 'pending' });
    const activeLeaves = await Leave.countDocuments({ status: 'approved' });

    const transitServices=await TransitService.countDocuments({active:true});
    const activeGymMembers = await GymMembership.countDocuments({ status: 'active' });

    const [stayRows,shortStayRooms,openRequests]=await Promise.all([
      HospitalityRoom.aggregate([{$match:{state:'occupied','currentStay.partySize':{$gt:0}}},{$group:{_id:null,guests:{$sum:'$currentStay.partySize'},rooms:{$sum:1}}}]),
      HospitalityRoom.countDocuments(),
      ServiceRequest.countDocuments({status:{$in:['open','in_progress']}})
    ]);
    return res.status(200).json({
      students: totalStudents,
      shortStay:{registeredGuests:stayRows[0]?.guests||0,occupiedRooms:stayRows[0]?.rooms||0,totalRooms:shortStayRooms},
      openRequests,
      rooms: {
        totalRooms,
        totalCapacity,
        occupiedBeds,
        occupancyRate: totalCapacity ? Math.round((occupiedBeds / totalCapacity) * 100) : 0,
      },
      leaves: {
        pending: pendingLeaves,
        active: activeLeaves,
      },
      transitServices,
      gymMembers: activeGymMembers,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
};

// Seven days of recorded attendance and measured kitchen waste.
// Dates use UTC to match the existing attendance records.
const getFoodWastageReport = async (req, res) => {
  try {
    const config=getRegion();
    const today = localDate(new Date(),config);
    const start = new Date(today + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() - 6);
    const startDate = start.toISOString().slice(0,10);
    const [totalStudents, optOuts, scans, logs] = await Promise.all([
      User.countDocuments({ role: 'student', status: 'active' }),
      MessOptOut.find({date: {$gte: startDate, $lte: today}}).select('date meals').lean(),
      MessAttendance.aggregate([
        {$match: {date: {$gte: startDate, $lte: today}}},
        {$group: {_id: '$date', count: {$sum: 1}}},
      ]),
      KitchenMealLog.find({date: {$gte: startDate, $lte: today}}).sort({date: -1, mealType: 1}).select('-recordedBy').lean(),
    ]);
    const report = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const date = d.toISOString().slice(0,10);
      report.push({
        ...dailyMetrics({
          date,
          registeredStudents: totalStudents,
          optOutCount: optOuts.filter(x => x.date === date).reduce((n,x)=>n + new Set(x.meals || []).size, 0),
          scans: scans.find(x => x._id === date)?.count || 0,
          kitchenLogs: logs.filter(x => x.date === date),
        }),
        day: d.toLocaleDateString('en-US', {weekday: 'short', timeZone:'UTC'}),
        partial: date === today,
      });
    }
    return res.json({totalStudents, today, report, logs, reportingTimezone: config.timezone});
  } catch (error) {
    console.error('[Waste Report]', error);
    return res.status(500).json({message:'Could not load measured waste report.'});
  }
};

const recordKitchenMealLog = async (req,res) => {
  const input = req.body;
  const error = validateKitchenLog(input, localDate());
  if(error) return res.status(400).json({message:error});
  const { date, mealType, preparedPortions, leftoverWasteKg, plateWasteKg } = input;
  try {
    const log = await KitchenMealLog.findOneAndUpdate(
      {date, mealType},
      {$set:{preparedPortions, leftoverWasteKg, plateWasteKg, recordedBy:req.user.id || req.user._id}},
      {upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true}
    ).select('-recordedBy');
    return res.json({message:'Kitchen measurement saved.',log});
  } catch (error) {
    console.error('[Kitchen Log]', error);
    return res.status(error.code === 11000 ? 409 : 500).json({message:'Kitchen measurement was not saved. Please retry.'});
  }
};

module.exports = {getDashboardStats, getFoodWastageReport, recordKitchenMealLog};
