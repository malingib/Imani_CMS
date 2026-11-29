import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, 
  Building2, 
  CreditCard, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  TrendingUp,
  Calendar,
  Shield,
  Settings,
  Plus,
  Edit,
  Trash2,
  UserPlus,
  BarChart3,
  Activity,
  Bell,
  Mail,
  Phone
} from 'lucide-react';
import { useApp } from '../src/lib/AppProvider';
import { useChurch } from '../src/lib/church-context';
import { createEnhancedTeamService } from '../src/lib/enhanced-team-service';
import { createEnhancedSubscriptionService } from '../src/lib/enhanced-subscription-service';
import { supabase } from '../src/lib/supabase';
import { StatsCard, EnhancedStatsCard } from './StatsCard';
import { Chart } from './Chart';
import { DataTable } from './DataTable';
import { GetStartedCards } from './GetStartedCards';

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

interface SubscriptionStatus {
  status: 'active' | 'suspended' | 'cancelled' | 'expired' | 'trialing';
  suspendedAt?: string;
  suspensionReason?: string;
  gracePeriodEnds?: string;
  trialEndsAt?: string;
}

const PlatformDashboardEnhanced = () => {
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const { activeChurchId, churches, fetchChurches } = useChurch();
  const teamService = createEnhancedTeamService();
  const subscriptionService = createEnhancedSubscriptionService();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<any>({ totalChurches: 0, totalMembers: 0, activeSubscriptions: 0, configuredMonthlyFees: 0, membersByChurch: {} });
  const [charts, setCharts] = useState<{ signups: { labels: string[]; datasets: any[] }; tiers: { labels: string[]; datasets: any[] } }>({
    signups: { labels: [], datasets: [] },
    tiers: { labels: [], datasets: [] },
  });
  const [recentSubscriptions, setRecentSubscriptions] = useState<any[]>([]);
  const [recentTeams, setRecentTeams] = useState<any[]>([]);
  const [upcomingRenewals, setUpcomingRenewals] = useState<any[]>([]);
  const [suspendedChurches, setSuspendedChurches] = useState<any[]>([]);
  const [selectedChurch, setSelectedChurch] = useState<string>(activeChurchId || '');
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  
  useEffect(() => {
    if (currentUser?.role !== 'SUPER_ADMIN') {
      navigate('/dashboard');
      return;
    }
    
    fetchData();
  }, [currentUser, activeChurchId, navigate]);
  
  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [
        churchesResult, 
        membersResult, 
        subscriptionsResult, 
        teamsResult,
        renewalsResult,
        suspendedResult
      ] = await Promise.all([
        supabase.from('churches').select('id, name, tier, status, created_at, monthly_fee, billing_status'),
        supabase.from('members').select('church_id'),
        supabase.from('subscriptions').select('church_id, tier, status, start_date, end_date, churches(name)'),
        supabase.from('teams').select('church_id, created_at'),
        subscriptionService.getUpcomingRenewals(),
        supabase.from('churches').select('id, name, status, suspended_at, suspension_reason').eq('status', 'suspended')
      ]);
      
      if (churchesResult.error) throw new Error(churchesResult.error.message);
      if (membersResult.error) throw new Error(membersResult.error.message);
      if (subscriptionsResult.error) throw new Error(subscriptionsResult.error.message);
      if (teamsResult.error) throw new Error(teamsResult.error.message);
      
      const churchesData = churchesResult.data || [];
      const membersData = membersResult.data || [];
      const subscriptionsData = subscriptionsResult.data || [];
      const teamsData = teamsResult.data || [];
      
      // Calculate stats
      const totalChurches = churchesData.length;
      const totalMembers = membersData.length;
      const activeSubscriptions = subscriptionsData.filter(s => s.status === 'active').length;
      const configuredMonthlyFees = churchesData.reduce((sum, c) => sum + (c.monthly_fee || 0), 0);
      const membersByChurch = membersData.reduce<Record<string, number>>((acc, row: any) => {
        if (row.church_id) acc[row.church_id] = (acc[row.church_id] || 0) + 1;
        return acc;
      }, {});
      
      setStats({
        totalChurches,
        totalMembers,
        activeSubscriptions,
        configuredMonthlyFees,
        membersByChurch,
      });

      const dated = churchesData
        .map((church: any) => church.created_at)
        .filter(Boolean)
        .sort();
      const monthKeys = [...new Set(dated.map((value: string) => {
        const date = new Date(value);
        return `${date.getFullYear()}-${String(date.getMonth()).padStart(2, '0')}`;
      }))].slice(-6);
      const months = monthKeys.length
        ? monthKeys.map(key => {
            const [year, month] = key.split('-').map(Number);
            return new Date(year, month, 1);
          })
        : Array.from({ length: 6 }, (_, index) => {
            const month = new Date();
            month.setDate(1);
            month.setMonth(month.getMonth() - (5 - index));
            return month;
          });
      const signupLabels = months.map(month => month.toLocaleString('en', { month: 'short' }));
      const signupCounts = months.map(month => churchesData.filter((church: any) => {
        const created = new Date(church.created_at);
        return created.getMonth() === month.getMonth() && created.getFullYear() === month.getFullYear();
      }).length);
      const tierLabels = ['basic', 'pro', 'enterprise'];
      const tierCounts = tierLabels.map(tier => churchesData.filter((church: any) => (church.tier || 'basic') === tier).length);
      setCharts({
        signups: {
          labels: signupLabels,
          datasets: [{ label: 'New workspaces', data: signupCounts, borderColor: '#0d9488', backgroundColor: 'rgba(13,148,136,0.12)', tension: 0.4, fill: true }],
        },
        tiers: {
          labels: tierLabels.map(tier => tier[0].toUpperCase() + tier.slice(1)),
          datasets: [{ label: 'Workspaces', data: tierCounts, backgroundColor: ['#6B7280', '#3B82F6', '#8B5CF6'] }],
        },
      });
      
      setRecentSubscriptions(subscriptionsData.slice(0, 5).map((sub: any) => ({
        ...sub,
        church_name: Array.isArray(sub.churches)
          ? sub.churches[0]?.name || 'Unknown Church'
          : sub.churches?.name || 'Unknown Church',
      })));
      setRecentTeams(teamsData.slice(0, 5));
      setUpcomingRenewals(renewalsResult || []);
      setSuspendedChurches(suspendedResult?.data || []);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };
  
  const handleRefresh = async () => {
    await fetchData();
  };
  
  const handleSuspendChurch = async (churchId: string) => {
    try {
      await subscriptionService.suspendSubscription(churchId, 'Administrative suspension');
      await fetchData();
    } catch (err) {
      console.error('Error suspending church:', err);
    }
  };
  
  const handleResumeChurch = async (churchId: string) => {
    try {
      // Update church status
      await supabase
        .from('churches')
        .update({
          status: 'active',
          suspended_at: null,
          suspension_reason: null,
        })
        .eq('id', churchId);
      
      // Update subscription status
      await supabase
        .from('subscriptions')
        .update({
          status: 'active',
        })
        .eq('church_id', churchId);
      
      await fetchData();
    } catch (err) {
      console.error('Error resuming church:', err);
    }
  };
  
  const columns = [
    {
      key: 'name',
      title: 'Church Name',
      render: (value: string, row: any) => (
        <div className="flex items-center space-x-3">
          <Building2 className="h-5 w-5 text-gray-400" />
          <span className="font-medium">{value}</span>
        </div>
      ),
    },
    {
      key: 'tier',
      title: 'Tier',
      render: (value: string) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          value === 'pro' ? 'bg-blue-100 text-blue-800' : 
          value === 'enterprise' ? 'bg-purple-100 text-purple-800' : 
          'bg-gray-100 text-gray-800'
        }`}>
          {value}
        </span>
      ),
    },
    {
      key: 'status',
      title: 'Status',
      render: (value: string) => (
        <div className="flex items-center space-x-2">
          {value === 'active' ? (
            <CheckCircle className="h-4 w-4 text-green-500" />
          ) : value === 'suspended' ? (
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
          ) : (
            <Clock className="h-4 w-4 text-gray-400" />
          )}
          <span className={`text-sm ${
            value === 'active' ? 'text-green-600' : 
            value === 'suspended' ? 'text-yellow-600' : 
            'text-gray-500'
          }`}>
            {value}
          </span>
        </div>
      ),
    },
    {
      key: 'members',
      title: 'Members',
      render: (value: number, row: any) => {
        const memberCount = stats.membersByChurch?.[row.id] || 0;
        return <span className="text-sm font-medium">{memberCount}</span>;
      },
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (value: any, row: any) => (
        <div className="flex space-x-2">
          {row.status === 'active' && (
            <button
              onClick={() => handleSuspendChurch(row.id)}
              className="text-yellow-600 hover:text-yellow-800"
              title="Suspend"
            >
              <AlertTriangle className="h-4 w-4" />
            </button>
          )}
          {row.status === 'suspended' && (
            <button
              onClick={() => handleResumeChurch(row.id)}
              className="text-green-600 hover:text-green-800"
              title="Resume"
            >
              <CheckCircle className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => setSelectedChurch(row.id)}
            className="text-blue-600 hover:text-blue-800"
            title="View Details"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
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
            <h3 className="text-sm font-medium text-red-800">Error Loading Dashboard</h3>
            <p className="mt-1 text-sm text-red-600">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-3 inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200"
            >
              Retry
            </button>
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
          <h1 className="text-2xl font-bold text-gray-900">Platform Dashboard</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage churches, subscriptions, teams, and billing across the platform
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={handleRefresh}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            Refresh
          </button>
        </div>
      </div>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Churches"
          value={stats.totalChurches}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatsCard
          title="Total Members"
          value={stats.totalMembers.toLocaleString()}
          icon={<Users className="h-5 w-5" />}
        />
        <StatsCard
          title="Active Subscriptions"
          value={stats.activeSubscriptions}
          icon={<CheckCircle className="h-5 w-5" />}
        />
        <StatsCard
          title="Configured Monthly Fees"
          value={`KES ${stats.configuredMonthlyFees.toLocaleString()}`}
          icon={<CreditCard className="h-5 w-5" />}
        />
      </div>
      
      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Chart
          type="line"
          title="Client workspaces added (last 6 months)"
          data={charts.signups}
        />
        
        <Chart
          type="pie"
          title="Workspaces by tier"
          data={charts.tiers}
        />
      </div>
      
      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => navigate('/tenants')}
            className="flex items-center justify-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <UserPlus className="h-6 w-6 text-blue-600 mr-2" />
            <span className="font-medium">Open client workspace</span>
          </button>
          <button
            onClick={() => navigate('/platform/billing')}
            className="flex items-center justify-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <CreditCard className="h-6 w-6 text-green-600 mr-2" />
            <span className="font-medium">Manage Subscriptions</span>
          </button>
          <button
            onClick={() => navigate('/platform/settings')}
            className="flex items-center justify-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Settings className="h-6 w-6 text-purple-600 mr-2" />
            <span className="font-medium">Platform Settings</span>
          </button>
        </div>
      </div>
      
      {/* Data Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Recent Subscriptions</h3>
          </div>
          <DataTable
            data={recentSubscriptions}
            columns={[
              {
                key: 'church_name',
                title: 'Church',
                render: (value: string) => (
                  <div className="flex items-center space-x-2">
                    <Building2 className="h-4 w-4 text-gray-400" />
                    <span className="text-sm">{value}</span>
                  </div>
                ),
              },
              {
                key: 'tier',
                title: 'Tier',
                render: (value: string) => (
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    value === 'pro' ? 'bg-blue-100 text-blue-800' : 
                    value === 'enterprise' ? 'bg-purple-100 text-purple-800' : 
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {value}
                  </span>
                ),
              },
              {
                key: 'status',
                title: 'Status',
                render: (value: string) => (
                  <span className={`text-sm ${
                    value === 'active' ? 'text-green-600' : 
                    value === 'suspended' ? 'text-yellow-600' : 
                    'text-gray-500'
                  }`}>
                    {value}
                  </span>
                ),
              },
              {
                key: 'start_date',
                title: 'Started',
                render: (value: string) => new Date(value).toLocaleDateString(),
              },
            ]}
          />
        </div>
        
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Upcoming Renewals</h3>
          </div>
          <DataTable
            data={upcomingRenewals}
            columns={[
              {
                key: 'churchName',
                title: 'Church',
                render: (value: string) => (
                  <div className="flex items-center space-x-2">
                    <Building2 className="h-4 w-4 text-gray-400" />
                    <span className="text-sm">{value}</span>
                  </div>
                ),
              },
              {
                key: 'currentTier',
                title: 'Tier',
                render: (value: string) => (
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    value === 'pro' ? 'bg-blue-100 text-blue-800' : 
                    value === 'enterprise' ? 'bg-purple-100 text-purple-800' : 
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {value}
                  </span>
                ),
              },
              {
                key: 'nextBillingDate',
                title: 'Renewal Date',
                render: (value: string) => new Date(value).toLocaleDateString(),
              },
              {
                key: 'amount',
                title: 'Amount',
                render: (value: number) => `KES ${value.toLocaleString()}`,
              },
            ]}
          />
        </div>
      </div>
      
      {/* Suspended Churches */}
      {suspendedChurches.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <h3 className="text-lg font-medium text-gray-900">Suspended Churches</h3>
              <span className="px-2 py-1 text-xs font-medium text-yellow-800 bg-yellow-100 rounded-full">
                {suspendedChurches.length}
              </span>
            </div>
          </div>
          <DataTable
            data={suspendedChurches}
            columns={[
              {
                key: 'name',
                title: 'Church',
                render: (value: string) => (
                  <div className="flex items-center space-x-2">
                    <Building2 className="h-4 w-4 text-gray-400" />
                    <span className="text-sm">{value}</span>
                  </div>
                ),
              },
              {
                key: 'suspension_reason',
                title: 'Reason',
                render: (value: string) => (
                  <span className="text-sm text-yellow-600">{value}</span>
                ),
              },
              {
                key: 'suspended_at',
                title: 'Suspended',
                render: (value: string) => new Date(value).toLocaleDateString(),
              },
              {
                key: 'actions',
                title: 'Actions',
                render: (value: any, row: any) => (
                  <button
                    onClick={() => handleResumeChurch(row.id)}
                    className="text-green-600 hover:text-green-800 text-sm font-medium"
                  >
                    Resume
                  </button>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}

export default PlatformDashboardEnhanced;