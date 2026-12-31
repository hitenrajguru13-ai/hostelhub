/**
 * FILE PURPOSE:
 * React Context for Authentication & User State Management.
 * Provides login, registration, logout, and current user profile state to all components via `useAuth()`.
  
 * CONNECTIONS & ROUTING:
 * - Wraps `App.jsx` with `AuthProvider`.
 * - Used by `Navbar.jsx`, `Sidebar.jsx`, `Login.jsx`, `Dashboard.jsx`, and all management pages to check user role and auth status.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, googleProvider } from '../firebase';
import { signInWithPopup, signOut as fbSignOut, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { apiService } from '../services/api';

const AuthContext = createContext();

// Pre-configured Demo Users for instant testing across all 4 roles
export const DEMO_USERS = {
  admin: {
    firebaseUid: 'demo-admin-uid-100',
    email: 'admin@local-demo.invalid',
    name: 'Super Admin',
    role: 'admin',
    studentId: 'ADM-001',
    hostelBlock: 'Admin Block',
    roomNumber: 'A-101',
    phone: '',
  },
  student: {
    firebaseUid: 'demo-student-uid-101',
    email: 'aarav@local-demo.invalid',
    name: 'Aarav Sharma',
    role: 'student',
    studentId: 'STU-1001',
    hostelBlock: 'A-Block',
    roomNumber: 'A-201',
    phone: '',
    dietaryPreference: 'veg',
  },
  mess_staff: {
    firebaseUid: 'demo-mess-uid-104',
    email: 'mess@local-demo.invalid',
    name: 'Chef Ramesh Kumar',
    role: 'mess_staff',
    studentId: 'MSS-001',
    hostelBlock: 'Mess Block',
    phone: '',
  },
  gym_staff: {
    firebaseUid: 'demo-gym-uid-105',
    email: 'gym@local-demo.invalid',
    name: 'Trainer Vikram Singh',
    role: 'gym_staff',
    studentId: 'GYM-001',
    hostelBlock: 'Sports Complex',
    phone: '',
  },
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => {
    try { const saved=localStorage.getItem('hms_user');const value=saved?JSON.parse(saved):null;return value&&localStorage.getItem('hms_token')?value:null; }
    catch { return null; }
  });
  const [loading, setLoading] = useState(false);
  const [activeRole, setActiveRole] = useState(() => currentUser?.role || null);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('hms_user', JSON.stringify(currentUser));
      setActiveRole(currentUser.role);
    } else {
      localStorage.removeItem('hms_user');
      localStorage.removeItem('hms_token');
      setActiveRole(null);
    }
  }, [currentUser]);

  // Username & Password Login
  const loginWithPassword = async (email, password) => {
    setLoading(true);
    try {
      const res = await apiService.login(email, password);
      if (res.token) {
        localStorage.setItem('hms_token', res.token);
      }
      setCurrentUser(res.user);
      setActiveRole(res.user.role);
      return res;
    } catch (err) {
      console.error('[AuthContext] Login error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Register Student
  const registerStudent = async (userData) => {
    setLoading(true);
    try {
      const res = await apiService.register(userData);
      if (res.token) {
        localStorage.setItem('hms_token', res.token);
      }
      setCurrentUser(res.user);
      setActiveRole(res.user.role);
      return res;
    } catch (err) {
      console.error('[AuthContext] Register error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Role Switcher
  const switchDemoRole = async (roleKey) => {
    setLoading(true);
    try {
      const demoUser = DEMO_USERS[roleKey];
      // Try login with default seeded credentials
      const defaultPasswords = {
        admin: 'admin123',
        student: 'student123',
        mess_staff: 'mess123',
        gym_staff: 'gym123',
      };
      const pass = defaultPasswords[roleKey] || 'student123';
      
      if (import.meta.env.VITE_ENABLE_DEMO_ROLE !== 'true') throw new Error('Demo login is disabled.');
      const res = await apiService.login(demoUser.email, pass);
      if (!res.token || !res.user) throw new Error('Demo login was not confirmed.');
      localStorage.setItem('hms_token', res.token);
      setCurrentUser(res.user);
      setActiveRole(res.user.role);
    } catch (err) {
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Login with Firebase Google
  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const idToken = await fbUser.getIdToken();
      const res = await apiService.syncAuth(idToken);
      if (res.token) localStorage.setItem('hms_token', res.token);
      setCurrentUser(res.user);
      setActiveRole(res.user.role);
    } catch (err) {
      console.error('Google Sign in Error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = async () => {
    try {
      await fbSignOut(auth);
    } catch (e) {}
    setCurrentUser(null);
    setActiveRole(null);
    localStorage.removeItem('hms_user');
    localStorage.removeItem('hms_token');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        activeRole,
        loginWithPassword,
        registerStudent,
        switchDemoRole,
        loginWithGoogle,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
