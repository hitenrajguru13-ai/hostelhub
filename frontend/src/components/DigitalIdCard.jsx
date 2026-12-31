/**
 * FILE PURPOSE:
 * Student Digital ID Card component.
 * Renders a visual ID badge with photo placeholder, student ID number, room info, dietary preference, and QR code SVG.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and rendered as a modal in `frontend/src/components/Navbar.jsx`.
 * - QR code is scanned by `SmartMessScanner.jsx` for mess entry.
 */

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Sparkles, Building, UserCheck, ShieldCheck } from 'lucide-react';

export const DigitalIdCard = ({ user }) => {
  if (!user) return null;

  const qrPayload = JSON.stringify({
    studentId: user.studentId || 'STU-1001',
    name: user.name,
    email: user.email,
    system: 'HMS_SMART_MESS',
  });

  return (
    <div
      className="glass-card glass-card-accent animate-fade-in"
      style={{
        maxWidth: '380px',
        padding: '24px',
        margin: '0 auto',
        background: '#edf5f0',
        borderRadius: '20px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Decorative background glow */}
      <div
        style={{
          position: 'absolute',
          top: '-40px',
          right: '-40px',
          width: '140px',
          height: '140px',
          borderRadius: '50%',
          background: 'rgba(99, 102, 241, 0.25)',
          filter: 'blur(30px)',
          pointerEvents: 'none',
        }}
      />

      {/* Card Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Building size={18} color="#255c83" /> Hostel Campus Digital ID
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Smart Mess & Campus Access Pass</p>
        </div>
        <span className="badge badge-student" style={{ fontSize: '0.7rem' }}>
          <ShieldCheck size={12} /> Verified
        </span>
      </div>

      {/* QR Code Container */}
      <div
        style={{
          background: '#ffffff',
          padding: '16px',
          borderRadius: '16px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          marginBottom: '20px',
        }}
      >
        <QRCodeSVG value={qrPayload} size={170} level="H" includeMargin={true} />
      </div>

      {/* Student Details */}
      <div style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h3 style={{ fontSize: '1.3rem', color: '#172b2a', marginBottom: '4px' }}>{user.name}</h3>
        <p style={{ fontSize: '0.85rem', color: '#255c83', fontWeight: '600' }}>ID: {user.studentId || 'STU-1001'}</p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '10px',
          background: '#edf3f0',
          padding: '12px',
          borderRadius: '12px',
          fontSize: '0.82rem',
          marginBottom: '16px',
        }}
      >
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Hostel Block</span>
          <strong style={{ color: '#172b2a' }}>{user.hostelBlock || 'A-Block'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Room Number</span>
          <strong style={{ color: '#172b2a' }}>{user.roomNumber || 'Unassigned'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Diet Preference</span>
          <strong style={{ color: '#176650', textTransform: 'capitalize' }}>{user.dietaryPreference || 'Veg'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Status</span>
          <strong style={{ color: '#245f8b' }}>Active Student</strong>
        </div>
      </div>

      <div style={{ textAlign: 'center' }}>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <Sparkles size={12} color="#976415" /> Present this QR code at Mess Counter for Meal Check-in
        </span>
      </div>
    </div>
  );
};
