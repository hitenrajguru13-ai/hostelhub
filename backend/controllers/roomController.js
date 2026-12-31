/**
 * FILE PURPOSE:
 * Controller logic for managing hostel room allocations.
 * Handles fetching rooms, adding new rooms, allocating students to rooms, and unassigning rooms.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/roomRoutes.js`.
 */

const Room = require('../models/Room');
const User = require('../models/User');
const HospitalityRoom=require('../models/HospitalityRoom');

// Get all rooms
const getRooms = async (req, res) => {
  try {
    if(req.user.role==='student'){
      const rooms=await Room.find({occupants:req.user.id||req.user._id}).select('roomNumber block capacity price type floor status occupants amenities').lean();
      return res.json(rooms.map(({occupants,...room})=>({...room,occupiedCount:Array.isArray(occupants)?occupants.length:0})));
    }
    if(req.user.role!=='admin') return res.status(403).json({message:'Room directory is administrator-only.'});
    const rooms = await Room.find().populate('occupants', 'name studentId');
    return res.status(200).json(rooms);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching rooms', error: error.message });
  }
};

// Create new room (Admin)
const createRoom = async (req, res) => {
  try {
    const { roomNumber, block, capacity, price, type, floor, amenities } = req.body;

    if(typeof roomNumber!=='string'||!roomNumber.trim())return res.status(400).json({message:'Enter a room number.'});
    if(await HospitalityRoom.exists({code:roomNumber.trim().toUpperCase()}))return res.status(409).json({message:'That code belongs to the separate front desk inventory.'});
    const existingRoom = await Room.findOne({ roomNumber, block });
    if (existingRoom) {
      return res.status(400).json({ message: `Room ${roomNumber} in ${block} already exists` });
    }

    if(typeof price!=='number'||!Number.isFinite(price)||price<0) return res.status(400).json({message:'Enter a valid monthly rent in the configured currency.'});
    const newRoom = new Room({
      roomNumber,
      block,
      capacity: capacity || 2,
      price,
      type: type || 'Non-AC',
      floor: floor || 1,
      amenities: amenities || ['Wi-Fi', 'Study Table', 'Cupboard'],
      status: 'available',
    });

    await newRoom.save();
    return res.status(201).json({ message: 'Room created successfully', room: newRoom });
  } catch (error) {
    return res.status(500).json({ message: 'Error creating room', error: error.message });
  }
};

// Assign student to room (Admin)
const assignStudentToRoom = async (req, res) => {
  try {
    const { roomId, userId } = req.body;

    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });

    if (room.occupants.length >= room.capacity) {
      return res.status(400).json({ message: 'Room is already at full capacity' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'Student user not found' });

    if (room.occupants.includes(userId)) {
      return res.status(400).json({ message: 'Student is already allocated to this room' });
    }

    room.occupants.push(userId);
    if (room.occupants.length >= room.capacity) {
      room.status = 'full';
    } else {
      room.status = 'occupied';
    }
    await room.save();

    user.roomNumber = room.roomNumber;
    user.hostelBlock = room.block;
    await user.save();

    return res.status(200).json({ message: `Assigned ${user.name} to Room ${room.roomNumber}`, room, user });
  } catch (error) {
    return res.status(500).json({ message: 'Error assigning student to room', error: error.message });
  }
};

// Unassign student from room
const unassignStudentFromRoom = async (req, res) => {
  try {
    const { roomId, userId } = req.body;

    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });

    room.occupants = room.occupants.filter((occId) => occId.toString() !== userId);
    if (room.occupants.length === 0) {
      room.status = 'available';
    } else {
      room.status = 'occupied';
    }
    await room.save();

    const user = await User.findById(userId);
    if (user) {
      user.roomNumber = 'Unassigned';
      await user.save();
    }

    return res.status(200).json({ message: 'Student unassigned from room', room });
  } catch (error) {
    return res.status(500).json({ message: 'Error unassigning student', error: error.message });
  }
};

// Delete room (Admin)
const deleteRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const room = await Room.findById(id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    // Unassign all occupants before deleting room
    if (room.occupants && room.occupants.length > 0) {
      await User.updateMany(
        { _id: { $in: room.occupants } },
        { $set: { roomNumber: 'Unassigned' } }
      );
    }

    await Room.findByIdAndDelete(id);
    return res.status(200).json({ message: `Room ${room.roomNumber} deleted successfully` });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting room', error: error.message });
  }
};

module.exports = {
  getRooms,
  createRoom,
  assignStudentToRoom,
  unassignStudentFromRoom,
  deleteRoom,
};
