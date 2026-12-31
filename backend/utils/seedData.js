const {getRegion,localDate}=require('./hostelRegion');
const HospitalityRoom=require('../models/HospitalityRoom');
const ServiceRequest=require('../models/ServiceRequest');
const {seedDemoNotices}=require('./notices');
const {seedDemoFacilities}=require('./facilities');
const seedFoodQuality=require('./seedFoodQuality');
const {seedDemoWelcomeGuide}=require('./welcomeGuide');

async function seedHospitalityExamples(){
  if(await HospitalityRoom.countDocuments()===0){
    await HospitalityRoom.insertMany([{code:'G-101',label:'Private room',capacity:2,state:'ready'},{code:'G-102',label:'Twin room',capacity:2,state:'dirty'},{code:'G-201',label:'Family room',capacity:4,state:'maintenance'}]);
  }
  if(await ServiceRequest.countDocuments()===0){
    const resident=await User.findOne({email:'aarav@local-demo.invalid'});
    if(resident)await ServiceRequest.create({requester:resident._id,category:'maintenance',subject:'Desk lamp not working',description:'The desk lamp does not switch on.',location:getRegion().features.residence?'A-201':'Lobby desk',status:'open',transitions:[{status:'open',at:new Date(),by:resident._id}]});
  }
  await seedDemoNotices(getRegion(),localDate());
  await seedDemoWelcomeGuide(getRegion());
  if(getRegion().features.facilities)await seedDemoFacilities(localDate());
  if(getRegion().features.foodQuality){
    const admin=await User.findOne({email:'admin@local-demo.invalid',role:'admin'});
    if(admin)await seedFoodQuality(admin._id,getRegion());
  }
}

const TransitService=require('../models/TransitService');
const {demoServices}=require('./transitDirectory');
/**
 * FILE PURPOSE:
 * Populates MongoDB with sample initial demo data on server start if the database is empty.
 * Creates demo users (Admin, Students, Mess Staff, Gym Staff), rooms, leaves, mess menus, mess attendance, and gym memberships.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and executed by `backend/server.js` when backend starts.
 */

const mongoose = require('mongoose');
const QRCode = require('qrcode');
const User = require('../models/User');
const Room = require('../models/Room');
const Leave = require('../models/Leave');
const MessMenu = require('../models/MessMenu');
const MessAttendance = require('../models/MessAttendance');
const MessOptOut = require('../models/MessOptOut');
const GymMembership = require('../models/GymMembership');

const seedInitialData = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      console.log('[Seed] Demo accounts already exist. Preserving account credentials.');
      await seedHospitalityExamples();
      return;
    }

    console.log('[Seed] Populating initial sample data for Hostel Management System...');

    // 1. Create Demo Users across all 4 roles
    const adminQr = await QRCode.toDataURL(JSON.stringify({ studentId: 'ADM-001', role: 'admin' }));
    const student1Qr = await QRCode.toDataURL(JSON.stringify({ studentId: 'STU-1001', name: 'Aarav Sharma' }));
    const student2Qr = await QRCode.toDataURL(JSON.stringify({ studentId: 'STU-1002', name: 'Priya Verma' }));
    const student3Qr = await QRCode.toDataURL(JSON.stringify({ studentId: 'STU-1003', name: 'Rohan Patel' }));
    const messQr = await QRCode.toDataURL(JSON.stringify({ studentId: 'MSS-001', role: 'mess_staff' }));
    const gymQr = await QRCode.toDataURL(JSON.stringify({ studentId: 'GYM-001', role: 'gym_staff' }));

    const users = await User.create([
      {
        firebaseUid: 'demo-admin-uid-100',
        name: 'Super Admin',
        email: 'admin@local-demo.invalid',
        password: 'admin123',
        role: 'admin',
        studentId: 'ADM-001',
        hostelBlock: 'Admin Block',
        roomNumber: 'A-101',
        phone: '',
        qrCodeData: adminQr,
      },
      {
        firebaseUid: 'demo-student-uid-101',
        name: 'Aarav Sharma',
        email: 'aarav@local-demo.invalid',
        password: 'student123',
        role: 'student',
        studentId: 'STU-1001',
        hostelBlock: 'A-Block',
        roomNumber: 'A-201',
        phone: '',
        dietaryPreference: 'veg',
        qrCodeData: student1Qr,
      },
      {
        firebaseUid: 'demo-student-uid-102',
        name: 'Priya Verma',
        email: 'priya@local-demo.invalid',
        password: 'student123',
        role: 'student',
        studentId: 'STU-1002',
        hostelBlock: 'B-Block',
        roomNumber: 'B-104',
        phone: '',
        dietaryPreference: 'non_veg',
        qrCodeData: student2Qr,
      },
      {
        firebaseUid: 'demo-student-uid-103',
        name: 'Rohan Patel',
        email: 'rohan@local-demo.invalid',
        password: 'student123',
        role: 'student',
        studentId: 'STU-1003',
        hostelBlock: 'A-Block',
        roomNumber: 'A-201',
        phone: '',
        dietaryPreference: 'jain',
        qrCodeData: student3Qr,
      },
      {
        firebaseUid: 'demo-mess-uid-104',
        name: 'Operations Staff',
        email: 'mess@local-demo.invalid',
        password: 'mess123',
        role: 'mess_staff',
        studentId: 'MSS-001',
        hostelBlock: 'Operations',
        phone: '',
        qrCodeData: messQr,
      },
      {
        firebaseUid: 'demo-gym-uid-105',
        name: 'Trainer Vikram Singh',
        email: 'gym@local-demo.invalid',
        password: 'gym123',
        role: 'gym_staff',
        studentId: 'GYM-001',
        hostelBlock: 'Sports Complex',
        phone: '',
        qrCodeData: gymQr,
      },
    ]);

    const studentAarav = users[1];
    const studentPriya = users[2];
    const studentRohan = users[3];

    if(getRegion().features.residence){
    // 2. Create Rooms
    const roomA201 = await Room.create({
      roomNumber: 'A-201',
      block: 'A-Block',
      capacity: 2,
      price: getRegion().region==='CA'?750:5000,
      type: 'AC',
      floor: 2,
      status: 'full',
      occupants: [studentAarav._id, studentRohan._id],
      amenities: ['Air Conditioner', 'Attached Bathroom', 'High-Speed Wi-Fi', 'Study Desk'],
    });

    const roomB104 = await Room.create({
      roomNumber: 'B-104',
      block: 'B-Block',
      capacity: 2,
      price: getRegion().region==='CA'?650:4000,
      type: 'Non-AC',
      floor: 1,
      status: 'occupied',
      occupants: [studentPriya._id],
      amenities: ['Ceiling Fan', 'Balcony View', 'Study Desk', 'Wardrobe'],
    });

    await Room.create({
      roomNumber: 'A-202',
      block: 'A-Block',
      capacity: 3,
      price: getRegion().region==='CA'?700:4500,
      type: 'AC',
      floor: 2,
      status: 'available',
      occupants: [],
      amenities: ['Air Conditioner', 'Wi-Fi', 'Wardrobe'],
    });

    // 3. Create Sample Leave Applications
    await Leave.create({
      student: studentRohan._id,
      studentId: studentRohan.studentId,
      studentName: studentRohan.name,
      roomNumber: 'A-201',
      startDate: new Date(Date.now() - 86400000 * 2),
      endDate: new Date(Date.now() + 86400000 * 3),
      reason: 'Attending cousin sister marriage in Ahmedabad',
      status: 'approved',
      reviewerName: 'Super Admin',
      comments: 'Approved. Enjoy the wedding!',
    });

    await Leave.create({
      student: studentPriya._id,
      studentId: studentPriya.studentId,
      studentName: studentPriya.name,
      roomNumber: 'B-104',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 86400000 * 4),
      reason: 'Medical checkup and family visit',
      status: 'pending',
    });

    }else{
      await User.updateMany({role:'student'},{$set:{roomNumber:'Unassigned',hostelBlock:'Guest accounts'}});
    }
    // Public transit examples are for the sample city, never fabricated local stops.
    if(await TransitService.countDocuments()===0) await TransitService.insertMany(demoServices(getRegion()));
    // 6. Create Gym Memberships
    if(getRegion().features.residence)await GymMembership.create({
      student: studentAarav._id,
      studentId: studentAarav.studentId,
      studentName: studentAarav.name,
      planType: 'Quarterly',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000 * 90),
      slotTime: 'Morning (6:30 AM - 8:00 AM)',
      status: 'active',
      amount: getRegion().gymRates.Quarterly??0,
    });

    await seedHospitalityExamples();
    console.log('[Seed] Sample data successfully populated!');
  } catch (error) {
    console.error('[Seed] Error populating seed data:', error);
    throw error;
  }
};

module.exports = seedInitialData;
