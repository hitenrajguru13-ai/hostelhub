/**
 * FILE PURPOSE:
 * System User Management page (Admin view).
 * Displays search and table list of all registered users (Students, Admins, Mess Staff, Gym Staff).
 * Allows searching by name/email/ID, changing user roles, and deleting user accounts.
 * 
 * CONNECTIONS & ROUTING:
 * - Navigated to via Sidebar tab `users` in `frontend/src/App.jsx`.
 * - Communicates with backend endpoints `/api/users`.
 */

import React, { useState, useEffect } from 'react';
import {useRegion} from '../context/RegionContext';
import {useAuth} from '../context/AuthContext';
import { apiService } from '../services/api';
import { Users, Search, Shield, User, Utensils, Dumbbell, Trash2, Edit } from 'lucide-react';

export const UserManagement = () => {
  const {settings}=useRegion();const {currentUser}=useAuth();
  const roleLabel={admin:'Administrator',student:settings?.propertyType==='hotel'?'Guest':'Resident',mess_staff:'Operations staff',gym_staff:'Fitness staff'};
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const blankAccount={name:'',email:'',password:'',role:'student'};
  const [form,setForm]=useState(blankAccount),[creating,setCreating]=useState(false),[showCreate,setShowCreate]=useState(false),[message,setMessage]=useState('');
  async function addAccount(e){e.preventDefault();setCreating(true);setMessage('');try{await apiService.createUser(form);setForm(blankAccount);setShowCreate(false);setMessage('Account created. Share the sign-in details securely with the invited person.');fetchUsers();}catch(err){setMessage(err.message);}finally{setCreating(false);}}

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await apiService.getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    try {
      await apiService.updateUser(userId, { role: newRole });
      fetchUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Delete user record?')) return;
    try {
      await apiService.deleteUser(userId);
      fetchUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.studentId && u.studentId.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={24} color="#255c83" /> Accounts & Staff Directory
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Manage account holders, property staff, and access roles.
          </p>
        </div>

        <div style={{ position: 'relative', minWidth: '260px' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Search by name, email, or account ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {!settings?.previewOnly&&<section className="glass-card" style={{padding:'20px'}}>
        <button className="btn btn-primary" type="button" onClick={()=>{setShowCreate(!showCreate);setForm(blankAccount);setMessage('');}}>{showCreate?'Cancel':'Create guest or staff account'}</button>
        {showCreate&&<form onSubmit={addAccount} style={{display:'grid',gap:12,maxWidth:520,marginTop:16}}>
          <label>Full name<input className="input-field" value={form.name} required maxLength={120} onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <label>Email<input className="input-field" type="email" value={form.email} required maxLength={254} onChange={e=>setForm({...form,email:e.target.value})}/></label>
          <label>Initial password<input className="input-field" type="password" autoComplete="new-password" value={form.password} required minLength={14} maxLength={72} onChange={e=>setForm({...form,password:e.target.value})}/></label>
          <label>Role<select className="input-field" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="student">{roleLabel.student}</option><option value="mess_staff">Operations staff</option><option value="gym_staff">Fitness staff</option></select></label>
          <p>For invited guests or staff only. Use a unique strong password and share it privately; never put passwords in public portfolio content.</p>
          <button className="btn btn-primary" disabled={creating} type="submit">{creating?'Creating…':'Create account'}</button>
        </form>}{message&&<p role="status">{message}</p>}
      </section>}
      {/* Users Table */}
      <div className="glass-card" style={{ padding: '20px' }}>
        {loading ? (
          <div>Loading user accounts...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px' }}>User Details</th>
                  <th style={{ padding: '10px' }}>ID / Code</th>
                  {settings?.features?.residence&&<th style={{ padding: '10px' }}>Resident room</th>}
                  <th style={{ padding: '10px' }}>Current Role</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const badgeClass =
                    u.role === 'admin'
                      ? 'badge-admin'
                      : u.role === 'mess_staff'
                      ? 'badge-mess'
                      : u.role === 'gym_staff'
                      ? 'badge-gym'
                      : 'badge-student';

                  return (
                    <tr key={u._id} style={{ borderBottom: '1px solid #f4f6f5' }}>
                      <td style={{ padding: '12px 10px', color: '#172b2a' }}>
                        <strong>{u.name}</strong>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</span>
                      </td>
                      <td style={{ padding: '12px 10px', color: '#255c83' }}>{u.studentId || 'N/A'}</td>
                      {settings?.features?.residence&&<td style={{ padding: '12px 10px', color: 'var(--text-muted)' }}>{u.hostelBlock} ({u.roomNumber || 'Unassigned'})</td>}
                      <td style={{ padding: '12px 10px' }}>
                        <span className={`badge ${badgeClass}`}>{roleLabel[u.role]||u.role}</span>
                      </td>
                      <td style={{ padding: '12px 10px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <select
                            className="input-field"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.75rem' }}
                            value={u.role}
                            disabled={u._id===currentUser?._id}
                            onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          >
                            <option value="student">{roleLabel.student}</option>
                            <option value="mess_staff">Operations staff</option>
                            <option value="gym_staff">Fitness staff</option>
                            <option value="admin">Admin</option>
                          </select>

                          <button
                            disabled={u._id===currentUser?._id}
                            onClick={() => handleDeleteUser(u._id)}
                            style={{ background: 'none', border: 'none', color: '#a93232', cursor: 'pointer' }}
                            title="Delete User"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
