/**
 * FILE PURPOSE:
 * Smart Mess QR Code & Manual Scanner component.
 * Allows Mess Staff to scan student digital ID QR codes or search student IDs to mark meal attendance in real time.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and rendered inside `frontend/src/pages/MessManagement.jsx`.
 * - Calls `apiService.post('/mess/scan-qr')` to record attendance on the backend server.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { apiService } from '../services/api';
import {useRegion} from '../context/RegionContext';
import { QrCode, Camera, CheckCircle2, AlertTriangle, XCircle, Search, UserCheck } from 'lucide-react';

export const SmartMessScanner = () => {
  const [manualId, setManualId] = useState('');
  const {settings,refresh}=useRegion();
  const mealType=settings?.currentMeal || null;
  const [scanResult, setScanResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef(null);

  // Initialize HTML5 QR Code Scanner
  useEffect(() => {
    let html5QrcodeScanner;
    if (isScanning) {
      html5QrcodeScanner = new Html5QrcodeScanner(
        'qr-reader',
        { fps: 10, qrbox: { width: 250, height: 250 } },
        /* verbose= */ false
      );

      html5QrcodeScanner.render(
        (decodedText) => {
          handleScan(decodedText);
          html5QrcodeScanner.clear();
          setIsScanning(false);
        },
        (error) => {
          // ignore scan frame errors
        }
      );
      scannerRef.current = html5QrcodeScanner;
    }

    return () => {
      if (html5QrcodeScanner) {
        html5QrcodeScanner.clear().catch(() => {});
      }
    };
  }, [isScanning]);

  const handleScan = async (scannedPayload, manual=false) => {
    setLoading(true);
    setScanResult(null);
    setErrorMsg('');

    try {
      const res = await apiService.scanMessAttendance({
        ...(manual?{studentId:scannedPayload}:{qrData:scannedPayload}),
      });

      setScanResult({
        success: true,
        message: res.message,
        student: res.student,
        mealType: res.mealType,
        timestamp: res.timestamp,
      });

      // Attendance confirmation is displayed without celebratory animations.
    } catch (err) {
      setErrorMsg(err.message || 'Scan failed or duplicate entry detected');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualId.trim()) return;
    handleScan(manualId.trim(), true);
    setManualId('');
  };

  return (
    <div className="glass-card animate-fade-in" style={{ padding: '24px', maxWidth: '650px', margin: '0 auto' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', color: '#172b2a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <QrCode size={22} color="#176650" /> Smart Mess Attendance Scanner
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Scan Student QR Code or Enter Student ID for instant attendance verification
          </p>
        </div>

        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          <span className="badge badge-mess">{mealType ? mealType+' open':'Meal service closed'}</span>
          <button className="btn btn-secondary" onClick={refresh} type="button">Refresh schedule</button>
        </div>
      </div>

      {/* Camera Scanner Container */}
      <div style={{ marginBottom: '20px', textAlign: 'center' }}>
        {!isScanning ? (
          <button
            onClick={() => setIsScanning(true)}
            className="btn btn-success"
            style={{ width: '100%', padding: '14px', fontSize: '1rem' }}
          >
            <Camera size={20} /> Launch Camera QR Scanner
          </button>
        ) : (
          <div>
            <div id="qr-reader" style={{ width: '100%', background: '#000', borderRadius: '12px', overflow: 'hidden' }}></div>
            <button
              onClick={() => setIsScanning(false)}
              className="btn btn-secondary"
              style={{ marginTop: '12px' }}
            >
              Close Camera
            </button>
          </div>
        )}
      </div>

      {/* Manual Input Backup */}
      <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Enter Student ID (e.g. STU-1001) or Email..."
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={16} /> Verify ID
        </button>
      </form>

      {/* Feedback Alert Box */}
      {loading && (
        <div className="glass-card" style={{ padding: '16px', textAlign: 'center', color: 'var(--primary)' }}>
          Verifying student credentials and recording attendance...
        </div>
      )}

      {scanResult && (
        <div
          className="glass-card glass-card-accent animate-fade-in"
          style={{
            padding: '20px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            borderRadius: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <CheckCircle2 size={32} color="#176650" />
            <div>
              <h3 style={{ color: '#176650', fontSize: '1.15rem' }}>Attendance Verified!</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Meal: <strong style={{ textTransform: 'capitalize', color: '#172b2a' }}>{scanResult.mealType}</strong> | Recorded at {new Date(scanResult.timestamp).toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '10px',
              background: '#edf3f0',
              padding: '12px',
              borderRadius: '10px',
              fontSize: '0.85rem',
            }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Student Name:</span>
              <strong style={{ display: 'block', color: '#172b2a' }}>{scanResult.student.name}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Student ID:</span>
              <strong style={{ display: 'block', color: '#255c83' }}>{scanResult.student.studentId}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Hostel & Room:</span>
              <strong style={{ display: 'block', color: '#172b2a' }}>{scanResult.student.hostelBlock} ({scanResult.student.roomNumber})</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Diet Preference:</span>
              <strong style={{ display: 'block', color: '#176650', textTransform: 'capitalize' }}>{scanResult.student.dietaryPreference || 'Veg'}</strong>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          className="glass-card animate-fade-in"
          style={{
            padding: '16px',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <AlertTriangle size={28} color="#a93232" />
          <div>
            <h4 style={{ color: '#a93232', fontSize: '1rem' }}>Check-in Restricted</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{errorMsg}</p>
          </div>
        </div>
      )}

    </div>
  );
};
