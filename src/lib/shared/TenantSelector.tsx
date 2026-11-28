import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

interface Church {
  id: string;
  name: string;
  slug: string;
  status: string;
  tier: string;
}

interface TenantSelectorProps {
  className?: string;
  showLabel?: boolean;
  onSelect?: (church: Church) => void;
  currentChurchId?: string;
}

export function TenantSelector({ 
  className = '', 
  showLabel = true, 
  onSelect,
  currentChurchId 
}: TenantSelectorProps) {
  const [churches, setChurches] = useState<Church[]>([]);
  const [selectedChurch, setSelectedChurch] = useState<string | null>(currentChurchId || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchChurches = async () => {
      try {
        const { data, error } = await supabase.from('churches').select('id, name, slug, status, tier');
        
        if (error) throw error;
        setChurches(data || []);
        
        // Set current church from session if not provided
        if (!currentChurchId) {
          const { data: { session } } = await supabase.auth.getSession();
          const currentChurchId = session?.user?.app_metadata?.church_id;
          if (currentChurchId) {
            setSelectedChurch(currentChurchId);
          }
        }
      } catch (error) {
        console.error('Error fetching churches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchChurches();
  }, [currentChurchId]);

  const handleChurchChange = async (churchId: string) => {
    setSelectedChurch(churchId);
    
    const selected = churches.find(c => c.id === churchId);
    if (selected) {
      // NOTE: app_metadata cannot be written from the browser (Supabase
      // rejects it in auth.updateUser). Switching the server-side tenant
      // context needs a SECURITY DEFINER RPC that validates membership and
      // updates auth.users, followed by a token refresh. Until that RPC
      // exists, this only changes the local selection.
      if (onSelect) onSelect(selected);
    }
  };

  if (loading) {
    return (
      <div className={`p-4 ${className}`}>
        <div className="flex items-center justify-between">
          {showLabel && <label className="block text-sm font-medium text-gray-700 mb-2">Church</label>}
          <div className="flex items-center">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
            <span className="text-sm text-gray-600">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  if (churches.length === 0) {
    return (
      <div className={`p-4 ${className}`}>
        {showLabel && <label className="block text-sm font-medium text-gray-700 mb-2">Church</label>}
        <div className="text-sm text-gray-600">No active churches found</div>
      </div>
    );
  }

  return (
    <div className={`p-4 ${className}`}>
      {showLabel && <label className="block text-sm font-medium text-gray-700 mb-2">Church</label>}
      <div className="relative">
        <select
          value={selectedChurch || ''}
          onChange={(e) => handleChurchChange(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">Select a church</option>
          {churches.map((church) => (
            <option key={church.id} value={church.id}>
              {church.name} ({church.slug}) - {church.tier}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}