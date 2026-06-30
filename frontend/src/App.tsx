import React from 'react';
import { useAuth } from './context/AuthContext.js';
import { useUrlSyncState } from './hooks/useUrlSyncState.js';
import { Sidebar } from './components/layout/Sidebar.js';
import { Header } from './components/layout/Header.js';
import Login from './pages/auth/Login.js';

// Farmer pages
import FarmerDashboard from './pages/farmer/Dashboard.js';
import DecisionPage from './pages/farmer/DecisionPage.js';
import CropComparison from './pages/farmer/CropComparison.js';
import HistoricalWeather from './pages/farmer/HistoricalWeather.js';
import Advisories from './pages/farmer/Advisories.js';

// Officer pages
import OfficerDashboard from './pages/officer/OfficerDashboard.js';

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard.js';

export default function App() {
  const { user } = useAuth();

  // If not logged in, show login page
  if (!user) {
    return <Login />;
  }

  // Define tabs based on role
  const farmerTabs = ['home', 'decisions', 'comparison', 'historical', 'advisories'];
  const officerTabs = ['officer_dashboard'];
  const adminTabs = ['admin_users', 'admin_crops', 'admin_ml', 'admin_climate', 'admin_audit'];

  let defaultTab = 'home';
  let allTabs: string[] = [];

  if (user.role === 'farmer') {
    defaultTab = 'home';
    allTabs = farmerTabs;
  } else if (user.role === 'officer') {
    defaultTab = 'officer_dashboard';
    allTabs = officerTabs;
  } else if (user.role === 'admin') {
    defaultTab = 'admin_users';
    allTabs = ['admin_users', 'admin_crops', 'admin_ml', 'admin_climate', 'admin_audit'];
  }

  const [activeTab, setActiveTab] = useUrlSyncState('tab', defaultTab, allTabs);

  // Render page content based on role and active tab
  const renderContent = () => {
    if (user.role === 'farmer') {
      switch (activeTab) {
        case 'home':
          return <FarmerDashboard />;
        case 'decisions':
          return <DecisionPage />;
        case 'comparison':
          return <CropComparison />;
        case 'historical':
          return <HistoricalWeather />;
        case 'advisories':
          return <Advisories />;
        default:
          return <FarmerDashboard />;
      }
    }

    if (user.role === 'officer') {
      return <OfficerDashboard />;
    }

    if (user.role === 'admin') {
      return <AdminDashboard />;
    }

    return <div className="p-6">Unknown role</div>;
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}