/**
 * FILE PURPOSE:
 * Hostel Gym Management page.
 * Allows students to view available gym membership plans, select workout time slots, and register for gym access.
 * Allows Gym Staff and Admins to view registered gym members.
 * 
 * CONNECTIONS & ROUTING:
 * - Navigated to via Sidebar tab `gym` in `frontend/src/App.jsx`.
 * - Communicates with backend endpoints `/api/gym/memberships` and `/api/gym/register`.
 */

import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import { Dumbbell, Plus, CheckCircle, Clock, Calendar } from 'lucide-react';

export const GymManagement = () => {
  const { activeRole } = useAuth();
  const {settings,money}=useRegion();
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [planType, setPlanType] = useState('Monthly');
  const [slotTime, setSlotTime] = useState('Evening (5:00 PM - 7:00 PM)');
  const [regSuccess, setRegSuccess] = useState('');
  useEffect(()=>{if(settings && !Object.hasOwn(settings.gymRates,planType)){setPlanType(Object.keys(settings.gymRates)[0]||'');}},[settings,planType]);

  const fetchMemberships = async () => {
    setLoading(true);
    try {
      const data = await apiService.getGymMemberships();
      setMemberships(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMemberships();
  }, [activeRole]);

  const handleRegister = async (e) => {
    e.preventDefault();
    if(!settings||!Object.hasOwn(settings.gymRates,planType))return alert('Select a configured plan.');
    try {
      await apiService.registerGym({ planType, slotTime });
      setRegSuccess('Gym membership registered successfully!');
      fetchMemberships();
      setTimeout(() => setRegSuccess(''), 4000);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '1.4rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Dumbbell size={24} color="#245f8b" /> Hostel Gym & Fitness Management
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          Student gym membership registration, slot timings, and active member directory
        </p>
      </div>

      {/* Student: Register for Gym */}
      {activeRole === 'student' && (
        <div className="glass-card glass-card-accent" style={{ padding: '24px', maxWidth: '550px' }}>
          <h3 style={{ fontSize: '1.15rem', color: '#172b2a', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Plus size={18} color="#245f8b" /> Gym Enrollment & Membership Plan
          </h3>

          {regSuccess && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(16,185,129,0.15)', color: '#176650', fontSize: '0.85rem', marginBottom: '14px' }}>
              {regSuccess}
            </div>
          )}

          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Select Plan</label>
              <select className="input-field" value={planType} onChange={(e) => setPlanType(e.target.value)}>
                {Object.entries(settings?.gymRates || {}).map(([plan,amount])=><option key={plan} value={plan}>{plan} plan ({money(amount)})</option>)}
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Preferred Gym Slot</label>
              <select className="input-field" value={slotTime} onChange={(e) => setSlotTime(e.target.value)}>
                <option value="Morning (6:00 AM - 8:00 AM)">Morning (6:00 AM - 8:00 AM)</option>
                <option value="Morning (8:00 AM - 10:00 AM)">Morning (8:00 AM - 10:00 AM)</option>
                <option value="Evening (5:00 PM - 7:00 PM)">Evening (5:00 PM - 7:00 PM)</option>
                <option value="Night (7:00 PM - 9:00 PM)">Night (7:00 PM - 9:00 PM)</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              <Dumbbell size={16} /> Enroll in Gym
            </button>
          </form>
        </div>
      )}

      {/* Gym Members Directory */}
      <div className="glass-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1.1rem', color: '#172b2a', marginBottom: '16px' }}>
          {['admin', 'gym_staff'].includes(activeRole) ? 'Active Gym Registered Members' : 'My Gym Membership Status'}
        </h3>

        {loading ? (
          <div>Loading memberships...</div>
        ) : memberships.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No gym memberships found. Enroll above to start!</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px' }}>Student</th>
                  <th style={{ padding: '10px' }}>Plan</th>
                  <th style={{ padding: '10px' }}>Slot Timing</th>
                  <th style={{ padding: '10px' }}>Validity</th>
                  <th style={{ padding: '10px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {memberships.map((m) => (
                  <tr key={m._id} style={{ borderBottom: '1px solid #f4f6f5' }}>
                    <td style={{ padding: '12px 10px', color: '#172b2a' }}>
                      <strong>{m.studentName}</strong>
                      <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.studentId}</span>
                    </td>
                    <td style={{ padding: '12px 10px', color: '#245f8b' }}>{m.planType} ({money(m.amount)})</td>
                    <td style={{ padding: '12px 10px', color: 'var(--text-muted)' }}>{m.slotTime}</td>
                    <td style={{ padding: '12px 10px', color: '#172b2a' }}>
                      {new Date(m.startDate).toLocaleDateString()} - {new Date(m.endDate).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px 10px' }}>
                      <span className="badge badge-approved">{m.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
