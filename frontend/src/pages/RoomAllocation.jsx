/**
 * FILE PURPOSE:
 * Hostel Room Management & Allocation page.
 * Allows viewing all rooms, filtering by block/type/status, creating new rooms (Admin),
 * and allocating or removing occupants from rooms.
 * 
 * CONNECTIONS & ROUTING:
 * - Navigated to via Sidebar tab `rooms` in `frontend/src/App.jsx`.
 * - Communicates with backend endpoints `/api/rooms` and `/api/rooms/allocate`.
 */

import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import { Home, Plus, UserPlus, UserMinus, ShieldAlert, Sparkles, CheckCircle2, Trash2 } from 'lucide-react';

export const RoomAllocation = () => {
  const { activeRole } = useAuth();
  const {settings,money}=useRegion();
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Form states
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newBlock, setNewBlock] = useState('A-Block');
  const [newCapacity, setNewCapacity] = useState('2');
  const [newPrice, setNewPrice] = useState('');
  const [newType, setNewType] = useState('AC');

  const fetchRoomsAndStudents = async () => {
    setLoading(true);
    try {
      const roomList = await apiService.getRooms();
      setRooms(roomList);
      if (activeRole === 'admin') {
        const userList = await apiService.getUsers('student');
        setStudents(userList);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoomsAndStudents();
  }, [activeRole]);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if(!settings || newPrice.trim()==='')return alert('Enter the rent in the configured currency.');
    try {
      await apiService.createRoom({
        roomNumber: newRoomNumber,
        block: newBlock,
        capacity: Number(newCapacity),
        price: Number(newPrice),
        type: newType,
      });
      setShowAddRoom(false);
      setNewRoomNumber('');
      fetchRoomsAndStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAssignStudent = async (e) => {
    e.preventDefault();
    if (!selectedRoom || !selectedStudentId) return;
    try {
      await apiService.assignRoom(selectedRoom._id, selectedStudentId);
      setShowAssignModal(false);
      setSelectedRoom(null);
      setSelectedStudentId('');
      fetchRoomsAndStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUnassignStudent = async (roomId, userId) => {
    if (!window.confirm('Remove student from this room?')) return;
    try {
      await apiService.unassignRoom(roomId, userId);
      fetchRoomsAndStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteRoom = async (roomId, roomNumber) => {
    if (!window.confirm(`Are you sure you want to delete Room ${roomNumber}? Any current occupants will be unassigned.`)) return;
    try {
      await apiService.deleteRoom(roomId);
      fetchRoomsAndStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Home size={24} color="#245f8b" /> {activeRole==='admin'?'Resident room allocation & beds':'My assigned room'}
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {activeRole==='admin'?'Manage long-term room capacities, blocks and resident assignments':'View your assigned room, rent and bed occupancy without exposing other residents’ names.'}
          </p>
        </div>

        {activeRole === 'admin' && (
          <button onClick={() => setShowAddRoom(true)} className="btn btn-primary">
            <Plus size={16} /> Add New Room
          </button>
        )}
      </div>

      {/* Room Grid Cards */}
      {loading ? (
        <div className="glass-card" style={{ padding: '24px', textAlign: 'center' }}>Loading room allocations...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '18px' }}>
          {rooms.map((room) => {
            const assignedCount=Number.isInteger(room.occupiedCount)?room.occupiedCount:(room.occupants?.length??0);
            const isFull=assignedCount>=room.capacity;
            return (
              <div key={room._id} className={`glass-card ${isFull ? '' : 'glass-card-accent'}`} style={{ padding: '20px', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '1.2rem', color: '#172b2a' }}>Room {room.roomNumber}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`badge ${room.type === 'AC' ? 'badge-mess' : 'badge-student'}`}>
                      {room.type}
                    </span>
                    {activeRole === 'admin' && (
                      <button
                        onClick={() => handleDeleteRoom(room._id, room.roomNumber)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: '#a93232',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          transition: 'all 0.2s ease',
                        }}
                        title="Delete Room"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                  <p>Block: <strong style={{ color: '#172b2a' }}>{room.block}</strong> | Floor: <strong style={{ color: '#172b2a' }}>{room.floor}</strong></p>
                  <p>Rent: <strong style={{ color: '#176650' }}>{money(room.price)}/month</strong></p>
                </div>

                {/* Occupants status bar */}
                <div style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '6px' }}>
                    <span>Occupancy</span>
                    <strong style={{ color: isFull ? '#f87171' : '#34d399' }}>
                      {assignedCount} / {room.capacity} beds
                    </strong>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: '#dce5e1', borderRadius: '4px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${(assignedCount / room.capacity) * 100}%`,
                        height: '100%',
                        background: isFull ? '#ef4444' : '#10b981',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>

                {/* List of Occupants */}
                {activeRole==='admin'?<div style={{ background: '#edf3f0', padding: '10px', borderRadius: '10px', fontSize: '0.82rem', marginBottom: '14px' }}>
                  <span style={{ color: 'var(--text-dim)', display: 'block', marginBottom: '4px' }}>Current Occupants:</span>
                  {room.occupants && room.occupants.length > 0 ? (
                    room.occupants.map((occ) => (
                      <div key={occ._id || occ} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0' }}>
                        <span style={{ color: '#172b2a' }}>{occ.name || occ.email || 'Student'} ({occ.studentId || 'STU'})</span>
                        {activeRole === 'admin' && (
                          <button
                            onClick={() => handleUnassignStudent(room._id, occ._id || occ)}
                            style={{ background: 'none', border: 'none', color: '#a93232', cursor: 'pointer' }}
                            title="Unassign Student"
                          >
                            <UserMinus size={14} />
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <span style={{ color: 'var(--text-muted)', italic: 'true' }}>No students currently assigned</span>
                  )}
                </div>:<div style={{background:'#edf3f0',padding:'10px',borderRadius:'10px',fontSize:'.82rem',marginBottom:'14px'}}>This is your assigned room. Other residents’ identities are private.</div>}

                {/* Admin Action */}
                {activeRole === 'admin' && !isFull && (
                  <button
                    onClick={() => { setSelectedRoom(room); setShowAssignModal(true); }}
                    className="btn btn-secondary"
                    style={{ width: '100%', fontSize: '0.82rem', padding: '6px' }}
                  >
                    <UserPlus size={14} /> Assign Student
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Room Modal */}
      {showAddRoom && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-card animate-fade-in" style={{ padding: '24px', width: '100%', maxWidth: '450px' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#172b2a', marginBottom: '16px' }}>Add New Hostel Room</h3>
            <form onSubmit={handleCreateRoom} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Room Number</label>
                <input type="text" className="input-field" placeholder="e.g. A-301" value={newRoomNumber} onChange={(e) => setNewRoomNumber(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Hostel Block</label>
                <select className="input-field" value={newBlock} onChange={(e) => setNewBlock(e.target.value)}>
                  <option value="A-Block">A-Block</option>
                  <option value="B-Block">B-Block</option>
                  <option value="C-Block">C-Block</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Bed Capacity</label>
                  <input type="number" className="input-field" value={newCapacity} onChange={(e) => setNewCapacity(e.target.value)} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Monthly Rent ({settings?.currency || 'currency unavailable'})</label>
                  <input type="number" className="input-field" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} required />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Type</label>
                <select className="input-field" value={newType} onChange={(e) => setNewType(e.target.value)}>
                  <option value="AC">AC</option>
                  <option value="Non-AC">Non-AC</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create Room</button>
                <button type="button" onClick={() => setShowAddRoom(false)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Student Modal */}
      {showAssignModal && selectedRoom && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-card animate-fade-in" style={{ padding: '24px', width: '100%', maxWidth: '420px' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#172b2a', marginBottom: '12px' }}>Assign Student to Room {selectedRoom.roomNumber}</h3>
            <form onSubmit={handleAssignStudent} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Select Student</label>
                <select className="input-field" value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)} required>
                  <option value="">-- Choose Student --</option>
                  {students.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.studentId || s.email}) - Current Room: {s.roomNumber || 'Unassigned'}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Assign Now</button>
                <button type="button" onClick={() => setShowAssignModal(false)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
