/**
 * FILE PURPOSE:
 * Root App Component for Hostel Management System frontend.
 * Manages active navigation tabs, authentication guard (renders Login page if not signed in),
 * and renders top Navbar, Sidebar, and active page component.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and rendered by `frontend/src/main.jsx`.
 * - Wraps whole app with `AuthProvider` (`frontend/src/context/AuthContext.jsx`).
 * - Displays active page component based on tab selection (`dashboard`, `rooms`, `leave`, `mess`, `gym`, `users`, `wastage`).
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Sidebar,navigationFor } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import {RegionProvider,useRegion} from './context/RegionContext';
import {WeatherCard} from './components/WeatherCard';
import {PwaProvider,StartupScreen} from './components/PwaInstall';

// Load feature workspaces when first visited instead of putting every module in the startup bundle.
const RoomAllocation=React.lazy(()=>import('./pages/RoomAllocation').then(m=>({default:m.RoomAllocation})));
const LeaveManagement=React.lazy(()=>import('./pages/LeaveManagement').then(m=>({default:m.LeaveManagement})));
const GymManagement=React.lazy(()=>import('./pages/GymManagement').then(m=>({default:m.GymManagement})));
const UserManagement=React.lazy(()=>import('./pages/UserManagement').then(m=>({default:m.UserManagement})));
const HostelSettings=React.lazy(()=>import('./pages/HostelSettings').then(m=>({default:m.HostelSettings})));
const TransitDirectory=React.lazy(()=>import('./pages/TransitDirectory').then(m=>({default:m.TransitDirectory})));
const HospitalityDesk=React.lazy(()=>import('./pages/HospitalityDesk').then(m=>({default:m.HospitalityDesk})));
const HelpDesk=React.lazy(()=>import('./pages/HelpDesk').then(m=>({default:m.HelpDesk})));
const Facilities=React.lazy(()=>import('./pages/Facilities').then(m=>({default:m.Facilities})));
const FoodQuality=React.lazy(()=>import('./pages/FoodQuality').then(m=>({default:m.FoodQuality})));
const First48Hours=React.lazy(()=>import('./pages/First48Hours').then(m=>({default:m.First48Hours})));
const DayPlanner=React.lazy(()=>import('./pages/DayPlanner').then(m=>({default:m.DayPlanner})));
const NoticeBoard=React.lazy(()=>import('./pages/NoticeBoard').then(m=>({default:m.NoticeBoard})));
const LiveTransit=React.lazy(()=>import('./pages/LiveTransit').then(m=>({default:m.LiveTransit})));
const WelcomeGuide=React.lazy(()=>import('./pages/WelcomeGuide').then(m=>({default:m.WelcomeGuide})));
const AccessibilityGuide=React.lazy(()=>import('./pages/WelcomeGuide').then(m=>({default:m.AccessibilityGuide})));

const defaultTabByRole = {
  admin: 'dashboard',
  student: 'dashboard',
  mess_staff: 'dashboard',
  gym_staff: 'dashboard',
};

const MainContent = () => {
  const { currentUser, activeRole } = useAuth();
  const {settings,error,refresh}=useRegion();
  const [activeTab, setActiveTab] = useState(() => defaultTabByRole[activeRole] || 'dashboard');

  React.useEffect(() => {
    if (activeRole && defaultTabByRole[activeRole]) {
      setActiveTab(defaultTabByRole[activeRole]);
    }
  }, [activeRole]);
  // Starting a new page should not strand a mobile guest halfway down the previous page.
  React.useEffect(() => { window.scrollTo({top:0,behavior:'instant'}); }, [activeTab]);

  if (!currentUser) {
    return <Login />;
  }

  if(!settings&&!error)return <StartupScreen/>;

  const selectedTab=navigationFor(activeRole,settings).some(([id])=>id===activeTab)?activeTab:'dashboard';
  const renderTabContent = () => {
    if(!settings)return <section className='glass-card settings-card'><p role='status'>{error||'Loading property workspace…'}</p>{error&&<button className='btn btn-secondary' onClick={refresh}>Retry</button>}</section>;
    switch (selectedTab) {
      case 'dashboard':
        return <Dashboard setActiveTab={setActiveTab} weather={<WeatherCard/>} />;
      case 'arrival':
        return <First48Hours onNavigate={setActiveTab}/>;
      case 'planner':
        return <DayPlanner onNavigate={setActiveTab}/>;
      case 'notices':
        return <NoticeBoard/>;
      case 'accessibility':
        return <AccessibilityGuide onNavigate={setActiveTab}/>;
      case 'guide':
        return <WelcomeGuide onNavigate={setActiveTab}/>;
      case 'desk':
        return <HospitalityDesk />;
      case 'requests':
        return <HelpDesk onNavigate={setActiveTab}/>;
      case 'facilities':
        return <Facilities />;
      case 'foodQuality':
        return <FoodQuality />;
      case 'users':
        return <UserManagement />;
      case 'rooms':
        return <RoomAllocation />;
      case 'leaves':
        return <LeaveManagement />;
      case 'transit':
        return <TransitDirectory liveTransit={<LiveTransit/>} />;
      case 'gym':
      case 'gym_members':
      case 'gym_register':
        return <GymManagement />;
      case 'settings':
        return activeRole==='admin'?<HostelSettings/>:<Dashboard setActiveTab={setActiveTab} weather={<WeatherCard/>}/>;
      default:
        return <Dashboard setActiveTab={setActiveTab} weather={<WeatherCard/>} />;
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a className="hh-skip-main" href="#hh-main">Skip to content</a>
      <Navbar />
      {settings?.previewOnly&&<div role="note" className="hh-preview-banner"><strong>Private UI review</strong><span>Fictional data only · Changes reset when the preview server stops · No live tracking, weather or real database</span></div>}
      <div className="hostel-layout"
        style={{
          display: 'flex',
          flex: 1,
          gap: '24px',
          padding: '0 24px 32px 24px',
          maxWidth: '1440px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        <main id="hh-main" tabIndex={-1} style={{ flex: 1, minWidth: 0 }}>
          <div key={selectedTab} className="hh-view-enter"><React.Suspense fallback={<section className="glass-card settings-card" role="status">Loading this workspace…</section>}>{renderTabContent()}</React.Suspense></div>
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <PwaProvider><AuthProvider>
      <RegionProvider><MainContent /></RegionProvider>
    </AuthProvider></PwaProvider>
  );
}
