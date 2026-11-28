import React from 'react';
import { useApp } from '../../src/lib/AppProvider';

// Global loading overlay to prevent flickering during state transitions
export const GlobalLoadingOverlay: React.FC = () => {
  const { loading } = useApp();
  
  if (loading !== 'data-loading') {
    return null;
  }
  
  return (
    <div className="fixed inset-0 bg-white bg-opacity-95 flex items-center justify-center z-50 transition-opacity duration-300">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-6 animate-spin" />
        <p className="text-xl text-gray-800 font-semibold">Loading your data...</p>
        <p className="text-gray-600 mt-2">Please wait a moment</p>
      </div>
    </div>
  );
};