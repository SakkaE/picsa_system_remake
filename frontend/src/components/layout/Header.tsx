import React from 'react';
import { useAuth } from '../../context/AuthContext.js';

export function Header() {
  const { user } = useAuth();
  return (
    <header className="bg-white border-b border-gray-200 px-6 py-3 flex justify-between items-center">
      <h2 className="text-lg font-semibold">PICSA Dashboard</h2>
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-600">{user?.name}</span>
        <span className="text-xs bg-gray-200 px-2 py-1 rounded-full capitalize">{user?.role}</span>
      </div>
    </header>
  );
}