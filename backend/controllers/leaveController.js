/**
 * FILE PURPOSE:
 * Controller logic for handling student leave requests.
 * Handles leave application submission, fetching leave applications, and approving/rejecting leaves by Admin.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/leaveRoutes.js`.
 */

const Leave = require('../models/Leave');
const User = require('../models/User');

// Apply for leave (Student)
const applyLeave = async (req, res) => {
  try {
    const { startDate, endDate, reason } = req.body;

    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ message: 'Start date, end date, and reason are required' });
    }

    const student = await User.findById(req.user.id || req.user._id);
    if (!student) return res.status(404).json({ message: 'Student user not found' });

    const newLeave = new Leave({
      student: student._id,
      studentId: student.studentId || 'STU-UNKNOWN',
      studentName: student.name,
      roomNumber: student.roomNumber || 'Unassigned',
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      status: 'pending',
    });

    await newLeave.save();
    return res.status(201).json({ message: 'Leave application submitted successfully', leave: newLeave });
  } catch (error) {
    return res.status(500).json({ message: 'Error applying for leave', error: error.message });
  }
};

// Get leave requests
const getLeaves = async (req, res) => {
  try {
    let leaves;
    if (req.user.role === 'admin') {
      leaves = await Leave.find().populate('student', 'name email studentId roomNumber').sort({ createdAt: -1 });
    } else {
      leaves = await Leave.find({ student: req.user.id || req.user._id }).sort({ createdAt: -1 });
    }
    return res.status(200).json(leaves);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching leaves', error: error.message });
  }
};

// Update leave status (Approve / Reject) (Admin only)
const updateLeaveStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comments } = req.body; // status: 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    const leave = await Leave.findById(id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });

    leave.status = status;
    leave.reviewedBy = req.user.id || req.user._id;
    leave.reviewerName = req.user.name || 'Admin';
    if (comments) leave.comments = comments;

    await leave.save();
    return res.status(200).json({ message: `Leave request ${status}`, leave });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating leave status', error: error.message });
  }
};

module.exports = {
  applyLeave,
  getLeaves,
  updateLeaveStatus,
};
