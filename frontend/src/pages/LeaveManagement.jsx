/**
 * FILE PURPOSE:
 * Leave Application Management page.
 * Allows students to submit new leave requests and view leave history.
 * Allows Admins to view all pending/past leave applications and approve or reject them.
 * 
 * CONNECTIONS & ROUTING:
 * - Navigated to via Sidebar tab `leave` in `frontend/src/App.jsx`.
 * - Communicates with backend endpoints `/api/leaves` and `/api/leaves/:id/status`.
 */

import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FileSpreadsheet, Send, CheckCircle2, XCircle, Clock, Calendar } from 'lucide-react';

export const LeaveManagement = () => {
  const { currentUser, activeRole } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form states (Student)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const data = await apiService.getLeaves();
      setLeaves(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [activeRole]);

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    try {
      await apiService.applyLeave({ startDate, endDate, reason });
      setSubmitSuccess('Leave application submitted successfully!');
      setStartDate('');
      setEndDate('');
      setReason('');
      fetchLeaves();
      setTimeout(() => setSubmitSuccess(''), 4000);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    const comments = prompt(`Add optional reviewer notes for ${status}:`);
    try {
      await apiService.updateLeaveStatus(id, status, comments || '');
      fetchLeaves();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '1.4rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileSpreadsheet size={24} color="#976415" /> Hostel Leave & Outing Management
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {activeRole === 'student'
            ? 'Submit leave applications and track Warden approval status'
            : 'Review, approve, or reject student hostel leave applications'}
        </p>
      </div>

      {/* Student: Apply for Leave Form */}
      {activeRole === 'student' && (
        <div className="glass-card glass-card-accent" style={{ padding: '24px', maxWidth: '600px' }}>
          <h3 style={{ fontSize: '1.15rem', color: '#172b2a', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Send size={18} color="#255c83" /> New Hostel Leave Application
          </h3>

          {submitSuccess && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(16,185,129,0.15)', color: '#176650', fontSize: '0.85rem', marginBottom: '14px' }}>
              {submitSuccess}
            </div>
          )}

          <form onSubmit={handleApplyLeave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Start Date</label>
                <input type="date" className="input-field" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>End Date</label>
                <input type="date" className="input-field" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Reason for Leave</label>
              <textarea
                className="input-field"
                rows="3"
                placeholder="e.g. Family function / Medical visit / Festival celebration..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              <Send size={16} /> Submit Application
            </button>
          </form>
        </div>
      )}

      {/* Leave Applications History Table */}
      <div className="glass-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1.1rem', color: '#172b2a', marginBottom: '16px' }}>
          {activeRole === 'admin' ? 'All Student Leave Applications' : 'My Leave Application History'}
        </h3>

        {loading ? (
          <div>Loading leave records...</div>
        ) : leaves.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', padding: '16px' }}>No leave applications found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px' }}>Student</th>
                  <th style={{ padding: '10px' }}>Room</th>
                  <th style={{ padding: '10px' }}>Dates</th>
                  <th style={{ padding: '10px' }}>Reason</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  {activeRole === 'admin' && <th style={{ padding: '10px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {leaves.map((item) => {
                  const badgeClass =
                    item.status === 'approved'
                      ? 'badge-approved'
                      : item.status === 'rejected'
                      ? 'badge-rejected'
                      : 'badge-pending';

                  return (
                    <tr key={item._id} style={{ borderBottom: '1px solid #f4f6f5' }}>
                      <td style={{ padding: '12px 10px', color: '#172b2a' }}>
                        <strong>{item.studentName}</strong>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.studentId}</span>
                      </td>
                      <td style={{ padding: '12px 10px', color: 'var(--text-muted)' }}>{item.roomNumber || 'A-201'}</td>
                      <td style={{ padding: '12px 10px', color: '#172b2a' }}>
                        {new Date(item.startDate).toLocaleDateString()} - {new Date(item.endDate).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '12px 10px', color: 'var(--text-muted)', maxWidth: '250px' }}>
                        {item.reason}
                        {item.comments && (
                          <span style={{ display: 'block', fontSize: '0.75rem', color: '#255c83', marginTop: '2px' }}>
                            Warden Note: {item.comments}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <span className={`badge ${badgeClass}`}>{item.status}</span>
                      </td>
                      {activeRole === 'admin' && (
                        <td style={{ padding: '12px 10px', textAlign: 'right' }}>
                          {item.status === 'pending' ? (
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button
                                onClick={() => handleUpdateStatus(item._id, 'approved')}
                                className="btn btn-success"
                                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleUpdateStatus(item._id, 'rejected')}
                                className="btn btn-danger"
                                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Reviewed by {item.reviewerName || 'Admin'}</span>
                          )}
                        </td>
                      )}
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
