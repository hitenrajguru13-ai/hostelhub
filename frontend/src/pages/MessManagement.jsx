/**
 * FILE PURPOSE:
 * Smart Mess & Dining Management page.
 * Displays daily mess menu, enables meal opt-out for students to avoid food waste,
 * enables editing menu items (Mess Staff/Admin), and embeds `SmartMessScanner.jsx` for QR attendance scanning.
 * 
 * CONNECTIONS & ROUTING:
 * - Navigated to via Sidebar tab `mess` in `frontend/src/App.jsx`.
 * - Embeds `SmartMessScanner.jsx` component.
 * - Communicates with backend endpoints `/api/mess/menu` and `/api/mess/opt-out`.
 */

import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Utensils, UtensilsCrossed, Edit, Check, AlertCircle, FileSpreadsheet, Sparkles } from 'lucide-react';

export const MessManagement = () => {
  const { activeRole, currentUser } = useAuth();
  const [menu, setMenu] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditingMenu, setIsEditingMenu] = useState(false);

  // Editable menu state
  const [breakfastInput, setBreakfastInput] = useState('');
  const [lunchInput, setLunchInput] = useState('');
  const [dinnerInput, setDinnerInput] = useState('');
  const [specialNoteInput, setSpecialNoteInput] = useState('');

  // Opt-out state (Student)
  const [optedOutMeals, setOptedOutMeals] = useState([]);
  const [optOutSaved, setOptOutSaved] = useState(false);

  // Attendance history (Mess Staff / Admin)
  const [logs, setLogs] = useState([]);

  const fetchMenu = async () => {
    setLoading(true);
    try {
      const data = await apiService.getMessMenu();
      setMenu(data);
      setBreakfastInput(data.breakfast ? data.breakfast.join(', ') : '');
      setLunchInput(data.lunch ? data.lunch.join(', ') : '');
      setDinnerInput(data.dinner ? data.dinner.join(', ') : '');
      setSpecialNoteInput(data.specialNote || '');

      if (activeRole === 'student') {
        const optRes = await apiService.getMyOptOut();
        setOptedOutMeals(optRes.meals || []);
      } else if (['admin', 'mess_staff'].includes(activeRole)) {
        const logRes = await apiService.getMessAttendanceLogs();
        setLogs(logRes.records || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, [activeRole]);

  const handleUpdateMenu = async (e) => {
    e.preventDefault();
    try {
      await apiService.updateMessMenu({
        breakfast: breakfastInput.split(',').map((s) => s.trim()).filter(Boolean),
        lunch: lunchInput.split(',').map((s) => s.trim()).filter(Boolean),
        dinner: dinnerInput.split(',').map((s) => s.trim()).filter(Boolean),
        specialNote: specialNoteInput,
      });
      setIsEditingMenu(false);
      fetchMenu();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleOptOutMeal = (meal) => {
    if (optedOutMeals.includes(meal)) {
      setOptedOutMeals(optedOutMeals.filter((m) => m !== meal));
    } else {
      setOptedOutMeals([...optedOutMeals, meal]);
    }
  };

  const handleSaveOptOut = async () => {
    try {
      await apiService.optOutMeal({
        meals: optedOutMeals,
      });
      setOptOutSaved(true);
      setTimeout(() => setOptOutSaved(false), 3000);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UtensilsCrossed size={24} color="#176650" /> Hostel Mess Menu & Smart Attendance
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Daily meal schedule, student opt-out notifications, and food waste management
          </p>
        </div>

        {['admin', 'mess_staff'].includes(activeRole) && !isEditingMenu && (
          <button onClick={() => setIsEditingMenu(true)} className="btn btn-primary">
            <Edit size={16} /> Edit Today's Menu
          </button>
        )}
      </div>

      {/* Student Opt-Out Notification Banner (Food Wastage Reduction Feature) */}
      {activeRole === 'student' && (
        <div
          className="glass-card glass-card-accent"
          style={{
            padding: '20px',
            background: '#edf5f0',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', color: '#176650', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={18} color="#976415" /> Meal Opt-Out (Food Wastage Reduction)
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Will you be eating outside today? Uncheck meals below to notify mess staff and prevent food wastage!
              </p>
            </div>

            <button onClick={handleSaveOptOut} className="btn btn-success" style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
              <Check size={14} /> Save My Meal Preference
            </button>
          </div>

          {optOutSaved && (
            <span style={{ fontSize: '0.8rem', color: '#176650', marginTop: '8px', display: 'inline-block' }}>
              ✓ Meal preference updated for today!
            </span>
          )}

          <div style={{ display: 'flex', gap: '16px', marginTop: '14px', flexWrap: 'wrap' }}>
            {['breakfast', 'lunch', 'dinner'].map((m) => {
              const isOptedOut = optedOutMeals.includes(m);
              return (
                <label
                  key={m}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: isOptedOut ? 'rgba(239, 68, 68, 0.2)' : '#edf3f0',
                    border: `1px solid ${isOptedOut ? '#ef4444' : 'var(--border-color)'}`,
                    color: isOptedOut ? '#f87171' : '#fff',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                    textTransform: 'capitalize',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={!isOptedOut}
                    onChange={() => handleToggleOptOutMeal(m)}
                  />
                  Dining for {m} {isOptedOut ? '(Opted Out)' : '✓'}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Menu Cards */}
      {isEditingMenu ? (
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.2rem', color: '#172b2a', marginBottom: '16px' }}>Edit Today's Mess Menu</h3>
          <form onSubmit={handleUpdateMenu} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Breakfast Items (comma separated)</label>
              <input type="text" className="input-field" value={breakfastInput} onChange={(e) => setBreakfastInput(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Lunch Items (comma separated)</label>
              <input type="text" className="input-field" value={lunchInput} onChange={(e) => setLunchInput(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Dinner Items (comma separated)</label>
              <input type="text" className="input-field" value={dinnerInput} onChange={(e) => setDinnerInput(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Special Note / Chef Special</label>
              <input type="text" className="input-field" value={specialNoteInput} onChange={(e) => setSpecialNoteInput(e.target.value)} />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button type="submit" className="btn btn-primary">Save Menu Updates</button>
              <button type="button" onClick={() => setIsEditingMenu(false)} className="btn btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
          
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', color: '#976415', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Utensils size={18} /> Breakfast (7:30 - 9:30 AM)
            </h3>
            <ul style={{ paddingLeft: '20px', color: '#172b2a', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {menu?.breakfast?.map((item, idx) => <li key={idx}>{item}</li>) || <li>Puri Bhaji, Tea/Coffee</li>}
            </ul>
          </div>

          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', color: '#245f8b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Utensils size={18} /> Lunch (12:30 - 2:30 PM)
            </h3>
            <ul style={{ paddingLeft: '20px', color: '#172b2a', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {menu?.lunch?.map((item, idx) => <li key={idx}>{item}</li>) || <li>Paneer Butter Masala, Dal, Rice, Roti</li>}
            </ul>
          </div>

          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', color: '#176650', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Utensils size={18} /> Dinner (7:30 - 9:30 PM)
            </h3>
            <ul style={{ paddingLeft: '20px', color: '#172b2a', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {menu?.dinner?.map((item, idx) => <li key={idx}>{item}</li>) || <li>Veg Biryani / Chicken Curry, Sweet</li>}
            </ul>
          </div>

        </div>
      )}

      {/* Attendance Logs (Mess Staff / Admin) */}
      {['admin', 'mess_staff'].includes(activeRole) && (
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', color: '#172b2a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={20} color="#255c83" /> Smart Mess Scan Logs (Today)
          </h3>

          {logs.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No attendance scans recorded for today yet. Use the Smart Scanner to check in students!</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '10px' }}>Student Name</th>
                    <th style={{ padding: '10px' }}>ID</th>
                    <th style={{ padding: '10px' }}>Meal</th>
                    <th style={{ padding: '10px' }}>Scan Method</th>
                    <th style={{ padding: '10px' }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log._id} style={{ borderBottom: '1px solid #f4f6f5' }}>
                      <td style={{ padding: '10px', color: '#172b2a' }}><strong>{log.studentName}</strong></td>
                      <td style={{ padding: '10px', color: '#255c83' }}>{log.studentId}</td>
                      <td style={{ padding: '10px', textTransform: 'capitalize', color: '#176650' }}>{log.mealType}</td>
                      <td style={{ padding: '10px' }}>
                        <span className="badge badge-student">{log.scanMethod === 'qr' ? 'QR Code Scan' : 'Manual ID'}</span>
                      </td>
                      <td style={{ padding: '10px', color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
