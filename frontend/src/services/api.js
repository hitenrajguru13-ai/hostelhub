/**
 * FILE PURPOSE:
 * Centralized HTTP API client service.
 * Configures base URL and request helper methods (`get`, `post`, `put`, `delete`) with automatic Bearer Token headers.
 * 
 * CONNECTIONS & ROUTING:
 * - Makes HTTP requests to backend server endpoints (`http://localhost:5000/api` or configured VITE_API_URL).
 * - Imported and used across frontend context (`AuthContext.jsx`) and pages (`Dashboard`, `RoomAllocation`, `LeaveManagement`, `MessManagement`, `GymManagement`, `UserManagement`, `FoodWastageReports`).
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const getHeaders = () => {
  const token = localStorage.getItem('hms_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const apiFetch = async (endpoint, options = {}) => {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      // The installable web app must never use a cached API/session response.
      cache:'no-store',
      headers: {
        ...getHeaders(),
        ...options.headers,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      const err=new Error(data.message || 'API request failed');err.status=response.status;throw err;
    }
    return data;
  } catch (err) {
    console.error(`[API Error] ${endpoint}:`, err.message);
    throw err;
  }
};

export const apiService = {
  // Auth
  login: (email, password) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (userData) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
  syncAuth: (idToken) => apiFetch('/auth/sync', { method: 'POST', headers: {Authorization: `Bearer ${idToken}`}, body: '{}' }),
  getProfile: () => apiFetch('/auth/me'),

  // Users (Admin)
  createUser: (userData) => apiFetch('/users', {method:'POST',body:JSON.stringify(userData)}),
  getUsers: (role) => apiFetch(`/users${role ? `?role=${role}` : ''}`),
  updateUser: (id, data) => apiFetch(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => apiFetch(`/users/${id}`, { method: 'DELETE' }),

  // Rooms
  getRooms: () => apiFetch('/rooms'),
  createRoom: (roomData) => apiFetch('/rooms', { method: 'POST', body: JSON.stringify(roomData) }),
  assignRoom: (roomId, userId) => apiFetch('/rooms/assign', { method: 'POST', body: JSON.stringify({ roomId, userId }) }),
  unassignRoom: (roomId, userId) => apiFetch('/rooms/unassign', { method: 'POST', body: JSON.stringify({ roomId, userId }) }),
  deleteRoom: (id) => apiFetch(`/rooms/${id}`, { method: 'DELETE' }),

  // Leaves
  getLeaves: () => apiFetch('/leaves'),
  applyLeave: (leaveData) => apiFetch('/leaves/apply', { method: 'POST', body: JSON.stringify(leaveData) }),
  updateLeaveStatus: (id, status, comments) => apiFetch(`/leaves/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, comments }) }),

  // Gym
  getGymMemberships: () => apiFetch('/gym'),
  registerGym: (gymData) => apiFetch('/gym/register', { method: 'POST', body: JSON.stringify(gymData) }),
  updateGymStatus: (id, status, slotTime) => apiFetch(`/gym/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, slotTime }) }),

  getSettings: () => apiFetch('/settings'),
  getTransit: () => apiFetch('/transit'),
  createTransit: (data)=>apiFetch('/transit',{method:'POST',body:JSON.stringify(data)}),
  updateTransit: (id,data)=>apiFetch('/transit/'+id,{method:'PUT',body:JSON.stringify(data)}),
  archiveTransit: id=>apiFetch('/transit/'+id+'/archive',{method:'PATCH'}),

  // Analytics
  getStats: () => apiFetch('/analytics/stats'),
};
