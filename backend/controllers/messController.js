/**
 * FILE PURPOSE:
 * Controller logic for Smart Mess & Dining operations.
 * Handles updating mess menus, recording QR code/manual attendance scans, logging meal opt-outs, and tracking food wastage.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/messRoutes.js`.
 */

const MessMenu = require('../models/MessMenu');
const MessAttendance = require('../models/MessAttendance');
const MessOptOut = require('../models/MessOptOut');
const User = require('../models/User');
const Leave = require('../models/Leave');

const { getRegion, localDate, currentMeal, MEALS } = require('../utils/hostelRegion');
const getTodayString = () => localDate();
// Get today / weekly menu
const getMessMenu = async (req, res) => {
  try {
    const today = getTodayString();
    let menu = await MessMenu.findOne({ date: today });

    if (!menu) {
      // Fallback default menu if not created for today
      menu = {
        date: today,
        dayOfWeek: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
        breakfast: ['Puri Bhaji', 'Pancakes / Tea / Coffee', 'Boiled Eggs / Fruit'],
        lunch: ['Paneer Butter Masala', 'Dal Tadka', 'Jeera Rice', 'Roti', 'Salad', 'Curd'],
        dinner: ['Veg Biryani / Chicken Curry', 'Mix Veg', 'Roti', 'Gulab Jamun'],
        specialNote: 'Wednesday Special Dessert',
      };
    }
    return res.status(200).json(menu);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching mess menu', error: error.message });
  }
};

// Update or create Mess Menu (Mess Staff / Admin)
const updateMessMenu = async (req, res) => {
  try {
    const { date, breakfast, lunch, dinner, specialNote } = req.body;
    const targetDate = date || getTodayString();
    const dayOfWeek = new Date(targetDate+'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone:'UTC' });

    let menu = await MessMenu.findOne({ date: targetDate });

    if (menu) {
      if (breakfast) menu.breakfast = breakfast;
      if (lunch) menu.lunch = lunch;
      if (dinner) menu.dinner = dinner;
      if (specialNote !== undefined) menu.specialNote = specialNote;
      menu.updatedBy = req.user.name || 'Mess Manager';
      await menu.save();
    } else {
      menu = new MessMenu({
        date: targetDate,
        dayOfWeek,
        breakfast: breakfast || [],
        lunch: lunch || [],
        dinner: dinner || [],
        specialNote: specialNote || '',
        updatedBy: req.user.name || 'Mess Manager',
      });
      await menu.save();
    }

    return res.status(200).json({ message: 'Mess menu updated successfully', menu });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating mess menu', error: error.message });
  }
};

// SMART MESS ATTENDANCE: Record Breakfast, Lunch, or Dinner scan
const recordAttendance = async (req, res) => {
  try {
    const { qrData, studentId, mealType: customMealType } = req.body;

    let targetStudentId = studentId;

    // If QR Code payload is passed, parse it
    if (qrData) {
      try {
        const parsed = JSON.parse(qrData);
        if (parsed.studentId) targetStudentId = parsed.studentId;
      } catch (e) {
        // Raw string might be the studentId directly
        targetStudentId = qrData;
      }
    }

    if (typeof targetStudentId !== 'string' || !targetStudentId.trim()) {
      return res.status(400).json({ message: 'Invalid scan: Student ID or QR payload required' });
    }

    // Find student in DB by studentId or email
    const student = await User.findOne({
      $or: [{ studentId: targetStudentId }, { email: targetStudentId }],
      role:'student', status:'active',
    });

    if (!student) {
      return res.status(404).json({ message: `Student ID '${targetStudentId}' not found` });
    }

    const today = getTodayString();
    const config=getRegion();
    const mealType=currentMeal(config);
    if(!mealType || (customMealType && customMealType!==mealType)) return res.status(400).json({message:'No matching meal is currently open in the hostel schedule.'});

    // Check if student is on approved leave today
    const now = new Date();
    const activeLeave = await Leave.findOne({
      student: student._id,
      status: 'approved',
      startDate: { $lte: now },
      endDate: { $gte: now },
    });

    if (activeLeave) {
      return res.status(400).json({
        message: `Student ${student.name} (${student.studentId}) is currently on approved LEAVE until ${new Date(activeLeave.endDate).toLocaleDateString()}`,
        student,
        mealType,
        isLeave: true,
      });
    }

    // Check if student explicitly opted out of this meal
    const optOutRecord = await MessOptOut.findOne({ studentId: student.studentId, date: today });
    if (optOutRecord && optOutRecord.meals.includes(mealType)) {
      return res.status(400).json({
        message: `Student ${student.name} had OPTED OUT of ${mealType.toUpperCase()} today`,
        student,
        mealType,
        isOptedOut: true,
      });
    }

    // Anti-duplicate check: Has student already attended this meal today?
    const existingScan = await MessAttendance.findOne({
      studentId: student.studentId,
      date: today,
      mealType,
    });

    if (existingScan) {
      return res.status(409).json({
        message: `DUPLICATE SCAN: ${student.name} already recorded ${mealType.toUpperCase()} attendance today at ${new Date(existingScan.timestamp).toLocaleTimeString()}`,
        student,
        mealType,
        alreadyMarked: true,
        scanRecord: existingScan,
      });
    }

    // Save attendance
    const attendanceRecord = new MessAttendance({
      student: student._id,
      studentId: student.studentId,
      studentName: student.name,
      date: today,
      mealType,
      scanMethod: qrData ? 'qr' : 'manual_id',
      markedBy: req.user ? req.user.name : 'Mess Staff',
    });

    await attendanceRecord.save();

    return res.status(200).json({
      success: true,
      message: `SUCCESS: ${mealType.toUpperCase()} attendance recorded for ${student.name} (${student.studentId})`,
      student: {
        name: student.name,
        studentId: student.studentId,
        hostelBlock: student.hostelBlock,
        roomNumber: student.roomNumber,
        dietaryPreference: student.dietaryPreference,
      },
      mealType,
      timestamp: attendanceRecord.timestamp,
    });
  } catch (error) {
    if(error.code===11000) return res.status(409).json({message:'Attendance already recorded for this meal.'});
    console.error('[Mess Attendance Error]', error);
    return res.status(500).json({ message: 'Failed to record attendance', error: error.message });
  }
};

// Get Attendance History & Today's Summary
const getAttendanceHistory = async (req, res) => {
  try {
    const { date, mealType } = req.query;
    const targetDate = date || getTodayString();

    const query = { date: targetDate };
    if (mealType) query.mealType = mealType;

    const records = await MessAttendance.find(query).sort({ timestamp: -1 });

    const totalStudents = await User.countDocuments({ role: 'student' });
    const breakfastCount = await MessAttendance.countDocuments({ date: targetDate, mealType: 'breakfast' });
    const lunchCount = await MessAttendance.countDocuments({ date: targetDate, mealType: 'lunch' });
    const dinnerCount = await MessAttendance.countDocuments({ date: targetDate, mealType: 'dinner' });

    return res.status(200).json({
      date: targetDate,
      totalStudents,
      summary: {
        breakfast: breakfastCount,
        lunch: lunchCount,
        dinner: dinnerCount,
      },
      records,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching attendance logs', error: error.message });
  }
};

// Student Meal Opt-Out Toggle (Helps reduce food wastage)
const toggleOptOut = async (req, res) => {
  try {
    const { date, meals, reason } = req.body;
    const targetDate = date || getTodayString();

    const student = await User.findById(req.user.id || req.user._id);
    if (!student) return res.status(404).json({ message: 'Student user not found' });

    let record = await MessOptOut.findOne({ studentId: student.studentId, date: targetDate });

    if (record) {
      record.meals = meals || [];
      if (reason) record.reason = reason;
      await record.save();
    } else {
      record = new MessOptOut({
        student: student._id,
        studentId: student.studentId,
        date: targetDate,
        meals: meals || [],
        reason: reason || 'Not dining in mess',
      });
      await record.save();
    }

    return res.status(200).json({ message: 'Meal preference updated', optOut: record });
  } catch (error) {
    return res.status(500).json({ message: 'Error saving meal opt-out preference', error: error.message });
  }
};

// Get Student's own Opt-Out
const getStudentOptOut = async (req, res) => {
  try {
    const today = getTodayString();
    const student = await User.findById(req.user.id || req.user._id);
    const record = await MessOptOut.findOne({ studentId: student.studentId, date: today });
    return res.status(200).json(record || { date: today, meals: [] });
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching opt-out status' });
  }
};

module.exports = {
  getMessMenu,
  updateMessMenu,
  recordAttendance,
  getAttendanceHistory,
  toggleOptOut,
  getStudentOptOut,
};
