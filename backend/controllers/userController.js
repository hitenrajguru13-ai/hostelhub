/**
 * FILE PURPOSE:
 * Controller logic for user management (Admin actions).
 * Handles listing all registered system users, updating roles/profiles, and removing users.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/userRoutes.js`.
 */

const User = require('../models/User');
const {normalizeAccount}=require('../utils/productionLaunch');

// Admin-only account creation. Password is hashed by User's save hook and never returned.
const createUser = async (req,res)=>{
 let data;
 try{if(req.body.role==='admin')return res.status(400).json({message:'Create a staff or guest account first. Administrator role changes require a separate explicit action.'});data=normalizeAccount(req.body);}catch(err){return res.status(400).json({message:err.message});}
 try{const user=await User.create(data);const {password,...safe}=user.toObject();return res.status(201).json(safe);}
 catch(err){if(err.code===11000)return res.status(409).json({message:'That email address is already assigned.'});return res.status(500).json({message:'Unable to create the account.'});}
};

// Get all users (Admin only)
const getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    const filter = role ? { role } : {};
    const users = await User.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
};

// Update user details or role
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, hostelBlock, roomNumber, phone, dietaryPreference, name } = req.body;

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if(role && String(req.user.id||req.user._id)===String(id)&&role!=='admin')return res.status(400).json({message:'You cannot change your own administrator role.'});
    if (role) user.role = role;
    if (hostelBlock) user.hostelBlock = hostelBlock;
    if (roomNumber) user.roomNumber = roomNumber;
    if (phone) user.phone = phone;
    if (dietaryPreference) user.dietaryPreference = dietaryPreference;
    if (name) user.name = name;

    await user.save();
    return res.status(200).json({ message: 'User updated successfully', user });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating user', error: error.message });
  }
};

// Delete user (Admin only)
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if(String(req.user.id||req.user._id)===String(id))return res.status(400).json({message:'You cannot delete your own account.'});
    await User.findByIdAndDelete(id);
    return res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting user', error: error.message });
  }
};

module.exports = {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
};
