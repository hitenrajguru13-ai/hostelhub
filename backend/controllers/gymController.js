/**
 * FILE PURPOSE:
 * Controller logic for hostel gym management.
 * Handles purchasing/registering gym memberships, selecting time slots, and listing active members for Gym Staff.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/gymRoutes.js`.
 */

const GymMembership = require('../models/GymMembership');
const User = require('../models/User');
const {getRegion}=require('../utils/hostelRegion');

// Apply / Register for Gym (Student)
const registerGym = async (req, res) => {
  try {
    const { planType, slotTime, startDate } = req.body;

    const student = await User.findById(req.user.id || req.user._id);
    if (!student) return res.status(404).json({ message: 'Student user not found' });

    const start = startDate ? new Date(startDate) : new Date();
    let end = new Date(start);
    if (planType === 'Monthly') end.setMonth(end.getMonth() + 1);
    else if (planType === 'Quarterly') end.setMonth(end.getMonth() + 3);
    else if (planType === 'Annual') end.setFullYear(end.getFullYear() + 1);

    const priceMap = getRegion().gymRates;
    if (!Object.hasOwn(priceMap,planType)) return res.status(400).json({message:'That membership plan is not configured.'});

    const membership = new GymMembership({
      student: student._id,
      studentId: student.studentId || 'STU-UNKNOWN',
      studentName: student.name,
      planType: planType || 'Monthly',
      startDate: start,
      endDate: end,
      slotTime: slotTime || 'Evening (5:00 PM - 7:00 PM)',
      amount: priceMap[planType],
      status: 'active',
    });

    await membership.save();
    return res.status(201).json({ message: 'Gym membership activated successfully', membership });
  } catch (error) {
    return res.status(500).json({ message: 'Error registering for gym', error: error.message });
  }
};

// Get Gym Memberships (Admin / Gym Staff sees all, Student sees own)
const getGymMemberships = async (req, res) => {
  try {
    let memberships;
    if (['admin', 'gym_staff'].includes(req.user.role)) {
      memberships = await GymMembership.find().populate('student', 'name email studentId roomNumber').sort({ createdAt: -1 });
    } else {
      memberships = await GymMembership.find({ student: req.user.id || req.user._id }).sort({ createdAt: -1 });
    }
    return res.status(200).json(memberships);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching gym memberships', error: error.message });
  }
};

// Update membership status (Gym Staff / Admin)
const updateGymMembershipStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, slotTime } = req.body;

    const membership = await GymMembership.findById(id);
    if (!membership) return res.status(404).json({ message: 'Gym membership not found' });

    if (status) membership.status = status;
    if (slotTime) membership.slotTime = slotTime;

    await membership.save();
    return res.status(200).json({ message: 'Gym membership updated', membership });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating gym membership' });
  }
};

module.exports = {
  registerGym,
  getGymMemberships,
  updateGymMembershipStatus,
};
