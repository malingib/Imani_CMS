import React from 'react';

interface LoadingState {
  isLoading: boolean;
  message?: string;
}

// A stable loading component that doesn't flicker
export const StableLoading: React.FC<LoadingState> = ({ isLoading, message = 'Loading...' }) => {
  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-gray-700 text-lg font-medium">{message}</p>
      </div>
    </div>
  );
};

// A simple static skeleton that doesn't animate
export const StaticSkeleton: React.FC<{ className?: string; lines?: number }> = ({ 
  className = '', 
  lines = 3 
}) => {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div 
          key={i} 
          className="h-4 bg-gray-200 rounded"
          style={{ width: i === 0 ? '60%' : i === lines - 1 ? '40%' : '100%' }}
        />
      ))}
    </div>
  );
};

// A card skeleton without animation
export const StaticCardSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`p-6 bg-gray-100 rounded-lg ${className}`}>
      <div className="h-6 bg-gray-200 rounded mb-4" />
      <div className="space-y-3">
        <div className="h-4 bg-gray-200 rounded" style={{ width: '80%' }} />
        <div className="h-4 bg-gray-200 rounded" style={{ width: '60%' }} />
        <div className="h-4 bg-gray-200 rounded" style={{ width: '70%' }} />
      </div>
    </div>
  );
};