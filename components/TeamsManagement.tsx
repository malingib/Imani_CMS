import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Edit, 
  Trash2, 
  UserPlus,
  Shield,
  Settings,
  Building2,
  Calendar,
  Activity,
  Bell,
  Mail,
  Phone,
  Search,
  Filter,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../src/lib/AppProvider';
import { useChurch } from '../src/lib/church-context';
import { createEnhancedTeamService } from '../src/lib/enhanced-team-service';
import { supabase } from '../src/lib/supabase';
import { StatsCard, EnhancedStatsCard } from './StatsCard';
import { Chart } from './Chart';
import { DataTable } from './DataTable';

interface Team {
  id: string;
  name: string;
  description?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
}

interface TeamMember {
  id: string;
  userId: string;
  teamId: string;
  role: 'leader' | 'member';
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatar?: string;
  };
}

interface TeamAnalytics {
  totalTeams: number;
  totalMembers: number;
  teamGrowth: number;
  activeTeams: number;
  inactiveTeams: number;
}

const TeamsManagement = () => {
  const { currentUser } = useApp();
  const { activeChurchId, churches } = useChurch();
  const teamService = createEnhancedTeamService();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamMembers, setTeamMembers] = useState<{ [teamId: string]: TeamMember[] }>({});
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [analytics, setAnalytics] = useState<TeamAnalytics | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  
  useEffect(() => {
    if (!activeChurchId) return;
    
    fetchTeams();
    fetchAnalytics();
  }, [activeChurchId]);
  
  useEffect(() => {
    if (selectedTeam) {
      fetchTeamMembers(selectedTeam);
    }
  }, [selectedTeam]);
  
  const fetchTeams = async () => {
    try {
      setLoading(true);
      const teamsData = await teamService.getTeams(activeChurchId!);
      setTeams(teamsData);
    } catch (err) {
      console.error('Error fetching teams:', err);
      setError(err instanceof Error ? err.message : 'Failed to load teams');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchTeamMembers = async (teamId: string) => {
    try {
      const membersData = await teamService.getTeamMembers(teamId);
      setTeamMembers(prev => ({ ...prev, [teamId]: membersData }));
    } catch (err) {
      console.error('Error fetching team members:', err);
    }
  };
  
  const fetchAnalytics = async () => {
    try {
      const analyticsData = await teamService.getTeamAnalytics(activeChurchId!);
      setAnalytics(analyticsData);
    } catch (err) {
      console.error('Error fetching analytics:', err);
    }
  };
  
  const filteredTeams = teams.filter(team => {
    const matchesSearch = team.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (team.description?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (filter === 'active') {
      return matchesSearch && team.createdAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (filter === 'inactive') {
      return matchesSearch && team.createdAt <= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
    return matchesSearch;
  });
  
  const handleCreateTeam = async (teamData: Omit<Team, 'id' | 'createdAt' | 'updatedAt' | 'memberCount'>) => {
    try {
      await teamService.createTeam(activeChurchId!, teamData);
      await fetchTeams();
      setShowCreateTeamModal(false);
    } catch (err) {
      console.error('Error creating team:', err);
    }
  };
  
  const handleAddMember = async (teamId: string, userId: string, role: 'leader' | 'member' = 'member') => {
    try {
      await teamService.addTeamMember(teamId, userId, role);
      await fetchTeamMembers(teamId);
      setShowAddMemberModal(false);
    } catch (err) {
      console.error('Error adding member:', err);
    }
  };
  
  const handleRemoveMember = async (teamMemberId: string) => {
    try {
      await teamService.removeTeamMember(teamMemberId);
      if (selectedTeam) {
        await fetchTeamMembers(selectedTeam);
      }
    } catch (err) {
      console.error('Error removing member:', err);
    }
  };
  
  const teamColumns = [
    {
      key: 'name',
      title: 'Team Name',
      render: (value: string, row: Team) => (
        <div className="flex items-center space-x-3">
          <div 
            className="w-4 h-4 rounded-full" 
            style={{ backgroundColor: row.color }}
          />
          <div>
            <span className="font-medium">{value}</span>
            {row.description && (
              <p className="text-sm text-gray-500">{row.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'memberCount',
      title: 'Members',
      render: (value: number) => (
        <div className="flex items-center space-x-2">
          <Users className="h-4 w-4 text-gray-400" />
          <span className="text-sm font-medium">{value}</span>
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: 'Created',
      render: (value: string) => new Date(value).toLocaleDateString(),
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (value: any, row: Team) => (
        <div className="flex space-x-2">
          <button
            onClick={() => setSelectedTeam(row.id)}
            className="text-blue-600 hover:text-blue-800"
            title="View Members"
          >
            <Users className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowAddMemberModal(true)}
            className="text-green-600 hover:text-green-800"
            title="Add Member"
          >
            <UserPlus className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];
  
  const memberColumns = [
    {
      key: 'user',
      title: 'Member',
      render: (user: any) => (
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
            {user.name.charAt(0)}
          </div>
          <div>
            <span className="font-medium">{user.name}</span>
            <p className="text-sm text-gray-500">{user.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      title: 'Role',
      render: (value: 'leader' | 'member') => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          value === 'leader' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {value}
        </span>
      ),
    },
    {
      key: 'joinedAt',
      title: 'Joined',
      render: (value: string) => new Date(value).toLocaleDateString(),
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (value: any, row: TeamMember) => (
        <button
          onClick={() => handleRemoveMember(row.id)}
          className="text-red-600 hover:text-red-800"
          title="Remove Member"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex">
          <AlertTriangle className="h-6 w-6 text-red-400 mr-3" />
          <div>
            <h3 className="text-sm font-medium text-red-800">Error Loading Teams</h3>
            <p className="mt-1 text-sm text-red-600">{error}</p>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage church teams, roles, and permissions
          </p>
        </div>
        <button
          onClick={() => setShowCreateTeamModal(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Team
        </button>
      </div>
      
      {/* Analytics */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard
            title="Total Teams"
            value={analytics.totalTeams}
            icon={<Users className="h-5 w-5" />}
            trend={{ direction: 'up', value: '+20%', period: 'last month' }}
          />
          <StatsCard
            title="Team Members"
            value={analytics.totalMembers}
            icon={<UserPlus className="h-5 w-5" />}
            trend={{ direction: 'up', value: '+15%', period: 'last month' }}
          />
          <StatsCard
            title="Active Teams"
            value={analytics.activeTeams}
            icon={<Activity className="h-5 w-5" />}
            trend={{ direction: 'up', value: '+10%', period: 'last month' }}
          />
          <StatsCard
            title="Team Growth"
            value={`${analytics.teamGrowth}%`}
            icon={<TrendingUp className="h-5 w-5" />}
            trend={{ direction: 'up', value: '+5%', period: 'last month' }}
          />
        </div>
      )}
      
      {/* Teams List */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">Teams</h3>
            <div className="flex space-x-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search teams..."
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as any)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="all">All Teams</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
        
        <DataTable
          data={filteredTeams}
          columns={teamColumns}
          searchable={false}
          emptyMessage="No teams found"
        />
      </div>
      
      {/* Team Members */}
      {selectedTeam && (
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">
                Team Members - {teams.find(t => t.id === selectedTeam)?.name}
              </h3>
              <button
                onClick={() => setShowAddMemberModal(true)}
                className="inline-flex items-center px-3 py-1 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700"
              >
                <UserPlus className="h-4 w-4 mr-1" />
                Add Member
              </button>
            </div>
          </div>
          
          <DataTable
            data={teamMembers[selectedTeam] || []}
            columns={memberColumns}
            searchable={false}
            emptyMessage="No members found"
          />
        </div>
      )}
      
      {/* Create Team Modal */}
      {showCreateTeamModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Team</h3>
              <CreateTeamForm
                onSubmit={handleCreateTeam}
                onCancel={() => setShowCreateTeamModal(false)}
              />
            </div>
          </div>
        </div>
      )}
      
      {/* Add Member Modal */}
      {showAddMemberModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Add Team Member</h3>
              <AddMemberForm
                teamId={selectedTeam!}
                churchId={activeChurchId!}
                onSubmit={handleAddMember}
                onCancel={() => setShowAddMemberModal(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Create Team Form Component
interface CreateTeamFormProps {
  onSubmit: (team: Omit<Team, 'id' | 'createdAt' | 'updatedAt' | 'memberCount'>) => void;
  onCancel: () => void;
}

function CreateTeamForm({ onSubmit, onCancel }: CreateTeamFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#6366f1');
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ name, description, color });
  };
  
  const colorOptions = [
    { name: 'Blue', value: '#6366f1' },
    { name: 'Green', value: '#10b981' },
    { name: 'Purple', value: '#8b5cf6' },
    { name: 'Red', value: '#ef4444' },
    { name: 'Yellow', value: '#f59e0b' },
    { name: 'Pink', value: '#ec4899' },
  ];
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="team-name" className="block text-sm font-medium text-gray-700 mb-1">
          Team Name
        </label>
        <input
          type="text"
          id="team-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>
      
      <div>
        <label htmlFor="team-description" className="block text-sm font-medium text-gray-700 mb-1">
          Description (Optional)
        </label>
        <textarea
          id="team-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>
      
      <div>
        <label htmlFor="team-color" className="block text-sm font-medium text-gray-700 mb-1">
          Team Color
        </label>
        <div className="flex space-x-2">
          {colorOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setColor(option.value)}
              className={`w-8 h-8 rounded-full border-2 ${
                color === option.value ? 'border-gray-900' : 'border-transparent'
              }`}
              style={{ backgroundColor: option.value }}
              title={option.name}
            />
          ))}
        </div>
      </div>
      
      <div className="flex justify-end space-x-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700"
        >
          Create Team
        </button>
      </div>
    </form>
  );
}

// Add Member Form Component
interface AddMemberFormProps {
  teamId: string;
  churchId: string;
  onSubmit: (teamId: string, userId: string, role: 'leader' | 'member') => void;
  onCancel: () => void;
}

function AddMemberForm({ teamId, churchId, onSubmit, onCancel }: AddMemberFormProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'leader' | 'member'>('member');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data: userId, error: lookupError } = await supabase.rpc('find_church_staff_id', {
        p_church_id: churchId,
        p_email: email.trim(),
      });
      if (lookupError) throw lookupError;
      if (!userId) {
        setError('No active staff account with that email belongs to this church.');
        return;
      }
      onSubmit(teamId, userId as string, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not look up that staff account.');
    } finally {
      setSubmitting(false);
    }
  };
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="member-email" className="block text-sm font-medium text-gray-700 mb-1">
          Member Email
        </label>
        <input
          type="email"
          id="member-email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>
      
      <div>
        <label htmlFor="member-role" className="block text-sm font-medium text-gray-700 mb-1">
          Role
        </label>
        <select
          id="member-role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'leader' | 'member')}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="member">Member</option>
          <option value="leader">Team Leader</option>
        </select>
      </div>
      
      {error && (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
      )}

      <div className="flex justify-end space-x-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 disabled:opacity-50"
        >
          {submitting ? 'Adding…' : 'Add Member'}
        </button>
      </div>
    </form>
  );
}

export default TeamsManagement;