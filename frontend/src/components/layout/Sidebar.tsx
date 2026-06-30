import React from 'react';
import { Home, Calendar, BarChart3, ClipboardList, Users, Settings, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';

interface Props {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: Props) {
  const { user, logout } = useAuth();

  const getNavItems = () => {
    if (!user) return [];
    const common = [
      { id: 'home', label: 'Dashboard', icon: Home },
      { id: 'forecast', label: 'Forecast', icon: Calendar },
      { id: 'decisions', label: 'Decisions', icon: ClipboardList },
    ];
    if (user.role === 'farmer') {
      return [...common, { id: 'historical', label: 'Climate History', icon: BarChart3 }];
    } else if (user.role === 'officer') {
      return [
        { id: 'officer_dashboard', label: 'Officer Dashboard', icon: Users },
        { id: 'advisories', label: 'Advisories', icon: ClipboardList },
      ];
    } else if (user.role === 'admin') {
      return [
        { id: 'admin_users', label: 'Users', icon: Users },
        { id: 'admin_crops', label: 'Crops', icon: BarChart3 },
        { id: 'admin_ml', label: 'ML Engine', icon: Settings },
        { id: 'admin_climate', label: 'Climate', icon: Calendar },
        { id: 'admin_audit', label: 'Audit', icon: ClipboardList },
      ];
    }
    return [];
  };

  const items = getNavItems();

  return (
    <aside className="w-64 bg-white border-r border-gray-200 h-screen flex flex-col">
      <div className="p-4 border-b">
        <h1 className="text-xl font-bold text-green-700">PICSA</h1>
        <p className="text-xs text-gray-500">Participatory Integrated Climate Services</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
              activeTab === item.id ? 'bg-green-50 text-green-700' : 'hover:bg-gray-100'
            }`}
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t">
        <div className="flex items-center justify-between">
          <span className="text-sm">{user?.name}</span>
         <button type="button" onClick={logout} aria-label = "Log out" title="Log out"className="text-gray-500 hover:text-red-600">
  <LogOut className="w-4 h-4" />
</button>
        </div>
      </div>
    </aside>
  );
}