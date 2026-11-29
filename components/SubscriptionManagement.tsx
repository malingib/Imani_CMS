import React, { useState, useEffect } from 'react';
import { useDialogAccessibility } from '../src/lib/use-dialog-accessibility';
import { 
  CreditCard, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  TrendingUp,
  Calendar,
  Settings,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Download,
  Bell,
  Mail,
  Phone,
  Search,
  Filter,
  Play,
  Pause,
  RotateCcw,
  DollarSign,
  Building2,
  FileText
} from 'lucide-react';
import { useApp } from '../src/lib/AppProvider';
import { useChurch } from '../src/lib/church-context';
import { createEnhancedSubscriptionService } from '../src/lib/enhanced-subscription-service';
import { supabase } from '../src/lib/supabase';
import { StatsCard, EnhancedStatsCard } from './StatsCard';
import { Chart } from './Chart';
import { DataTable } from './DataTable';

interface ChurchSubscription {
  id: string;
  church_id: string;
  tier: 'basic' | 'pro' | 'enterprise';
  status: 'active' | 'suspended' | 'cancelled' | 'expired' | 'trialing';
  start_date?: string;
  end_date?: string | null;
  church_name?: string;
  monthly_fee?: number;
  billing_status?: string;
  suspended_at?: string;
  suspension_reason?: string;
  grace_period_ends?: string;
  trial_ends_at?: string;
  auto_renew?: boolean;
  billing_email?: string;
  invoicing_preferences?: {
    email: boolean;
    sms: boolean;
  };
}

interface SubscriptionChange {
  id: string;
  changeType: 'upgrade' | 'downgrade' | 'extension' | 'cancellation';
  fromTier?: 'basic' | 'pro' | 'enterprise';
  toTier?: 'basic' | 'pro' | 'enterprise';
  requestedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate: string;
  proratedAmount?: number;
  notes?: string;
}

interface PaymentMethod {
  id: string;
  type: 'mpesa' | 'bank' | 'card' | 'cheque';
  provider?: string;
  accountNumber?: string;
  isDefault: boolean;
  isActive: boolean;
  lastUsedAt?: string;
  metadata?: Record<string, any>;
}

interface UpcomingRenewal {
  churchId: string;
  churchName: string;
  currentTier: 'basic' | 'pro' | 'enterprise';
  nextBillingDate: string;
  amount: number;
}

interface SubscriptionAnalytics {
  activeMonthlyPlanFees: number;
  activeSubscriptions: number;
  suspendedSubscriptions: number;
  expiringSoon: number;
  monthlyFeesByTier: {
    basic: number;
    pro: number;
    enterprise: number;
  };
}

const maskAccountNumber = (value?: string) => {
  if (!value) return '';
  const compact = value.replace(/\s+/g, '');
  return compact.length <= 4 ? '••••' : `•••• ${compact.slice(-4)}`;
};

const SubscriptionManagement = () => {
  const { currentUser } = useApp();
  const { activeChurchId, churches } = useChurch();
  const subscriptionService = createEnhancedSubscriptionService();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<ChurchSubscription[]>([]);
  const [subscriptionChanges, setSubscriptionChanges] = useState<SubscriptionChange[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [upcomingRenewals, setUpcomingRenewals] = useState<UpcomingRenewal[]>([]);
  const [analytics, setAnalytics] = useState<SubscriptionAnalytics | null>(null);
  const [selectedSubscription, setSelectedSubscription] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const upgradeDialogRef = useDialogAccessibility(showUpgradeModal, () => setShowUpgradeModal(false));
  const suspendDialogRef = useDialogAccessibility(showSuspendModal, () => setShowSuspendModal(false));
  const paymentMethodDialogRef = useDialogAccessibility(showPaymentModal, () => setShowPaymentModal(false));
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'expiring'>('all');
  
  useEffect(() => {
    fetchSubscriptions();
    fetchAnalytics();
    fetchUpcomingRenewals();
  }, [activeChurchId]);
  
  useEffect(() => {
    if (selectedSubscription) {
      fetchSubscriptionChanges(selectedSubscription);
      fetchPaymentMethods();
    }
  }, [selectedSubscription]);
  
  const fetchSubscriptions = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('subscriptions')
        .select(`
          *,
          churches(name, tier, status, monthly_fee, billing_status, suspended_at, suspension_reason, grace_period_days, trial_ends_at, auto_renew, billing_email)
        `)
        .order('start_date', { ascending: false });
      
      if (error) throw new Error(error.message);
      
      setSubscriptions((data || []).map((sub: any) => ({
        ...sub,
        church_name: sub.churches?.name ?? sub.church_name ?? 'Unknown church',
        monthly_fee: sub.churches?.monthly_fee ?? sub.monthly_fee ?? 0,
        billing_status: sub.churches?.billing_status ?? sub.billing_status,
        suspended_at: sub.churches?.suspended_at ?? sub.suspended_at,
        suspension_reason: sub.churches?.suspension_reason ?? sub.suspension_reason,
        trial_ends_at: sub.churches?.trial_ends_at ?? sub.trial_ends_at,
        auto_renew: sub.churches?.auto_renew ?? sub.auto_renew ?? true,
        billing_email: sub.churches?.billing_email ?? sub.billing_email,
      })));
    } catch (err) {
      console.error('Error fetching subscriptions:', err);
      setError(err instanceof Error ? err.message : 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchSubscriptionChanges = async (subscriptionId: string) => {
    try {
      const { data, error } = await supabase
        .from('subscription_changes')
        .select('*')
        .eq('subscription_id', subscriptionId)
        .order('effective_date', { ascending: false });
      
      if (error) throw new Error(error.message);
      
      setSubscriptionChanges(data || []);
    } catch (err) {
      console.error('Error fetching subscription changes:', err);
    }
  };
  
  const fetchPaymentMethods = async () => {
    try {
      if (!selectedSubscription) return;
      
      const churchId = subscriptions.find(s => s.id === selectedSubscription)?.church_id;
      if (!churchId) return;
      
      const { data, error } = await supabase
        .from('payment_methods')
        .select('*')
        .eq('church_id', churchId);
      
      if (error) throw new Error(error.message);
      
      setPaymentMethods(data || []);
    } catch (err) {
      console.error('Error fetching payment methods:', err);
    }
  };
  
  const fetchAnalytics = async () => {
    try {
      if (!activeChurchId) {
        setAnalytics(null);
        return;
      }
      const analyticsData = await subscriptionService.getSubscriptionAnalytics(activeChurchId);
      setAnalytics(analyticsData);
    } catch (err) {
      console.error('Error fetching analytics:', err);
    }
  };
  
  const fetchUpcomingRenewals = async () => {
    try {
      const renewalsData = await subscriptionService.getUpcomingRenewals();
      setUpcomingRenewals(renewalsData);
    } catch (err) {
      console.error('Error fetching renewals:', err);
    }
  };
  
  const filteredSubscriptions = subscriptions.filter(sub => {
    const matchesSearch = (sub.church_name || '').toLowerCase().includes(searchQuery.toLowerCase());
    
    if (filter === 'active') {
      return matchesSearch && sub.status === 'active';
    }
    if (filter === 'suspended') {
      return matchesSearch && sub.status === 'suspended';
    }
    if (filter === 'expiring') {
      const endDate = sub.end_date ? new Date(sub.end_date).getTime() : Number.NaN;
      const now = Date.now();
      return matchesSearch && Number.isFinite(endDate) && endDate >= now && endDate <= now + 30 * 24 * 60 * 60 * 1000;
    }
    return matchesSearch;
  });
  
  const handleUpgradeSubscription = async (subscriptionId: string, newTier: 'basic' | 'pro' | 'enterprise', notes?: string) => {
    try {
      await subscriptionService.upgradeSubscription(subscriptions.find(s => s.id === subscriptionId)!.church_id, newTier, notes);
      await fetchSubscriptions();
      setShowUpgradeModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the subscription plan.');
    }
  };
  
  const handleSuspendSubscription = async (subscriptionId: string, reason: string, gracePeriodDays?: number) => {
    try {
      await subscriptionService.suspendSubscription(subscriptions.find(s => s.id === subscriptionId)!.church_id, reason, gracePeriodDays);
      await fetchSubscriptions();
      setShowSuspendModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not suspend the subscription.');
    }
  };
  
  const handleResumeSubscription = async (subscriptionId: string) => {
    const subscription = subscriptions.find(s => s.id === subscriptionId);
    if (!subscription) {
      setError('The selected subscription could not be found. Refresh the list and try again.');
      return;
    }
    const confirmed = window.confirm('Reactivate this church subscription? If it was suspended for payment failure, a verified paid invoice is required.');
    if (!confirmed) return;
    try {
      await subscriptionService.resumeSubscription(subscription.church_id);
      await fetchSubscriptions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reactivate the subscription.');
    }
  };
  
  const handleAddPaymentMethod = async (method: Omit<PaymentMethod, 'id' | 'lastUsedAt'>) => {
    const churchId = activeChurchId ||
      subscriptions.find(s => s.id === selectedSubscription)?.church_id ||
      subscriptions[0]?.church_id;
    if (!churchId) return;

    await subscriptionService.addPaymentMethod(churchId, method);
    setShowPaymentModal(false);
    if (selectedSubscription) await fetchPaymentMethods();
  };
  
  const subscriptionColumns = [
    {
      key: 'church_name',
      title: 'Church',
      render: (value: string) => (
        <div className="flex items-center space-x-3">
          <Building2 className="h-5 w-5 text-gray-400" />
          <span className="font-medium">{value}</span>
        </div>
      ),
    },
    {
      key: 'tier',
      title: 'Tier',
      render: (value: 'basic' | 'pro' | 'enterprise') => (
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
      render: (value: string, row: ChurchSubscription) => (
        <div className="flex items-center space-x-2">
          {value === 'active' ? (
            <CheckCircle className="h-4 w-4 text-green-500" />
          ) : value === 'suspended' ? (
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
          ) : value === 'expired' ? (
            <Clock className="h-4 w-4 text-red-500" />
          ) : (
            <Clock className="h-4 w-4 text-gray-400" />
          )}
          <span className={`text-sm ${
            value === 'active' ? 'text-green-600' : 
            value === 'suspended' ? 'text-yellow-600' : 
            value === 'expired' ? 'text-red-600' : 
            'text-gray-500'
          }`}>
            {value}
          </span>
          {row.suspension_reason && (
            <span className="text-xs text-yellow-600">({row.suspension_reason})</span>
          )}
        </div>
      ),
    },
    {
      key: 'monthly_fee',
      title: 'Monthly Fee',
      render: (value: number) => `KES ${value?.toLocaleString() || '0'}`,
    },
    {
      key: 'end_date',
      title: 'Next Billing',
      render: (value: string | null, row: ChurchSubscription) => {
        if (!value && !row.trial_ends_at) return '—';
        const date = value ? new Date(value) : new Date(row.trial_ends_at!);
        const isExpiring = date <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        
        return (
          <div className="flex items-center space-x-2">
            <Calendar className="h-4 w-4 text-gray-400" />
            <span className={`text-sm ${isExpiring ? 'text-red-600' : 'text-gray-600'}`}>
              {date.toLocaleDateString()}
            </span>
            {isExpiring && (
              <span className="text-xs text-red-600">Expiring Soon</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (value: any, row: ChurchSubscription) => (
        <div className="flex space-x-2">
          {row.status === 'active' && (
            <>
              <button
                onClick={() => {
                  setSelectedSubscription(row.id);
                  setShowUpgradeModal(true);
                }}
                className="text-blue-600 hover:text-blue-800"
                title="Upgrade/Downgrade"
              >
                <Edit className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  setSelectedSubscription(row.id);
                  setShowSuspendModal(true);
                }}
                className="text-yellow-600 hover:text-yellow-800"
                title="Suspend"
              >
                <Pause className="h-4 w-4" />
              </button>
            </>
          )}
          {row.status === 'suspended' && (
            <button
              onClick={() => handleResumeSubscription(row.id)}
              className="text-green-600 hover:text-green-800"
              title="Resume"
            >
              <Play className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => setSelectedSubscription(row.id)}
            className="text-gray-600 hover:text-gray-800"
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
            <h3 className="text-sm font-medium text-red-800">Error Loading Subscriptions</h3>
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
          <h1 className="text-2xl font-bold text-gray-900">Subscription Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage church subscriptions, renewals, and billing
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            type="button"
            onClick={() => { void Promise.all([fetchSubscriptions(), fetchUpcomingRenewals()]); }}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </button>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-teal-600 hover:bg-teal-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Payment Method
          </button>
        </div>
      </div>
      
      {/* Analytics */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard
            title="Active Monthly Plan Fees"
            value={`KES ${analytics.activeMonthlyPlanFees.toLocaleString()}`}
            icon={<DollarSign className="h-5 w-5" />}
          />
          <StatsCard
            title="Active Subscriptions"
            value={analytics.activeSubscriptions}
            icon={<CheckCircle className="h-5 w-5" />}
          />
          <StatsCard
            title="Suspended"
            value={analytics.suspendedSubscriptions}
            icon={<AlertTriangle className="h-5 w-5" />}
          />
          <StatsCard
            title="Expiring Soon"
            value={analytics.expiringSoon}
            icon={<Clock className="h-5 w-5" />}
          />
        </div>
      )}
      
      {/* Revenue Chart */}
      {analytics && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <Chart
            type="bar"
            title="Active Monthly Fees by Tier"
            currency="KES"
            data={{
              labels: ['Basic', 'Pro', 'Enterprise'],
              datasets: [{
                label: 'Active monthly plan fees',
                data: [
                  analytics.monthlyFeesByTier.basic,
                  analytics.monthlyFeesByTier.pro,
                  analytics.monthlyFeesByTier.enterprise,
                ],
                backgroundColor: ['#173b3a', '#b58a45', '#527d77'],
              }],
            }}
          />
        </div>
      )}
      
      {/* Subscriptions List */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">Church Subscriptions</h3>
            <div className="flex space-x-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search churches..."
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as any)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="all">All Subscriptions</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="expiring">Expiring Soon</option>
              </select>
            </div>
          </div>
        </div>
        
        <DataTable
          data={filteredSubscriptions}
          columns={subscriptionColumns}
          searchable={false}
          emptyMessage="No subscriptions found"
        />
      </div>
      
      {/* Upcoming Renewals */}
      {upcomingRenewals.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center space-x-2">
              <Clock className="h-5 w-5 text-yellow-500" />
              <h3 className="text-lg font-medium text-gray-900">Upcoming Renewals</h3>
              <span className="px-2 py-1 text-xs font-medium text-yellow-800 bg-yellow-100 rounded-full">
                {upcomingRenewals.length}
              </span>
            </div>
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
                render: (value: 'basic' | 'pro' | 'enterprise') => (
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
      )}
      
      {/* Subscription Details */}
      {selectedSubscription && (
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">
                Subscription Details - {subscriptions.find(s => s.id === selectedSubscription)?.church_name}
              </h3>
              <button
                onClick={() => setSelectedSubscription(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
          
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Subscription Info */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">Subscription Information</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm text-gray-500">Tier:</span>
                    <span className="ml-2 text-sm font-medium">
                      {subscriptions.find(s => s.id === selectedSubscription)?.tier}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Status:</span>
                    <span className={`ml-2 text-sm font-medium ${
                      subscriptions.find(s => s.id === selectedSubscription)?.status === 'active' ? 'text-green-600' :
                      subscriptions.find(s => s.id === selectedSubscription)?.status === 'suspended' ? 'text-yellow-600' :
                      'text-gray-600'
                    }`}>
                      {subscriptions.find(s => s.id === selectedSubscription)?.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Monthly Fee:</span>
                    <span className="ml-2 text-sm font-medium">
                      KES {subscriptions.find(s => s.id === selectedSubscription)?.monthly_fee?.toLocaleString() || '0'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Auto Renew:</span>
                    <span className="ml-2 text-sm font-medium">
                      {subscriptions.find(s => s.id === selectedSubscription)?.auto_renew ? 'Yes' : 'No'}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Payment Methods */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">Payment Methods</h4>
                <div className="space-y-3">
                  {paymentMethods.map((method) => (
                    <div key={method.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                      <div className="flex items-center space-x-3">
                        {method.type === 'mpesa' && <Phone className="h-4 w-4 text-green-600" />}
                        {method.type === 'bank' && <CreditCard className="h-4 w-4 text-blue-600" />}
                        {method.type === 'card' && <CreditCard className="h-4 w-4 text-purple-600" />}
                        {method.type === 'cheque' && <FileText className="h-4 w-4 text-gray-600" />}
                        <div>
                          <span className="text-sm font-medium">{method.type}</span>
                          {method.accountNumber && (
                            <p className="text-xs text-gray-500" aria-label="Masked payment account">{maskAccountNumber(method.accountNumber)}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {method.isDefault && (
                          <span className="text-xs text-blue-600">Default</span>
                        )}
                        {method.isActive && (
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        )}
                      </div>
                    </div>
                  ))}
                  {paymentMethods.length === 0 && (
                    <p className="text-sm text-gray-500">No payment methods found</p>
                  )}
                </div>
              </div>
            </div>
            
            {/* Subscription History */}
            {subscriptionChanges.length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Subscription History</h4>
                <div className="border border-gray-200 rounded-lg">
                  {subscriptionChanges.map((change) => (
                    <div key={change.id} className="p-4 border-b border-gray-200 last:border-b-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className={`text-sm font-medium ${
                            change.changeType === 'upgrade' ? 'text-green-600' :
                            change.changeType === 'downgrade' ? 'text-yellow-600' :
                            'text-blue-600'
                          }`}>
                            {change.changeType}
                          </span>
                          {change.fromTier && change.toTier && (
                            <span className="ml-2 text-sm text-gray-600">
                              {change.fromTier} → {change.toTier}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-600">{new Date(change.effectiveDate).toLocaleDateString()}</p>
                          {change.proratedAmount && (
                            <p className="text-xs text-gray-500">Prorated: KES {change.proratedAmount.toLocaleString()}</p>
                          )}
                        </div>
                      </div>
                      {change.notes && (
                        <p className="mt-2 text-sm text-gray-600">{change.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Upgrade Modal */}
      {showUpgradeModal && selectedSubscription && (
        <UpgradeSubscriptionModal
          subscription={subscriptions.find(s => s.id === selectedSubscription)!}
          onUpgrade={handleUpgradeSubscription}
          onCancel={() => setShowUpgradeModal(false)}
        />
      )}
      
      {/* Suspend Modal */}
      {showSuspendModal && selectedSubscription && (
        <SuspendSubscriptionModal
          subscription={subscriptions.find(s => s.id === selectedSubscription)!}
          onSuspend={handleSuspendSubscription}
          onCancel={() => setShowSuspendModal(false)}
        />
      )}

      {/* Payment Method Modal */}
      {showPaymentModal && (
        <PaymentMethodModal
          onAdd={handleAddPaymentMethod}
          onCancel={() => setShowPaymentModal(false)}
        />
      )}
    </div>
  );
}

// Upgrade Subscription Modal
interface UpgradeModalProps {
  subscription: ChurchSubscription;
  onUpgrade: (subscriptionId: string, newTier: 'basic' | 'pro' | 'enterprise', notes?: string) => void;
  onCancel: () => void;
}

function UpgradeSubscriptionModal({ subscription, onUpgrade, onCancel }: UpgradeModalProps) {
  const [newTier, setNewTier] = useState<'basic' | 'pro' | 'enterprise'>(subscription.tier);
  const [notes, setNotes] = useState('');
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpgrade(subscription.id, newTier, notes);
  };
  
  const tierPrices = {
    basic: 1000,
    pro: 3000,
    enterprise: 8000,
  };
  
  const currentPrice = tierPrices[subscription.tier];
  const newPrice = tierPrices[newTier];
  const proratedAmount = newPrice - currentPrice;
  
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4">
      <div ref={upgradeDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="upgrade-subscription-title" className="mx-auto my-8 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mt-3">
          <h3 id="upgrade-subscription-title" className="mb-4 text-lg font-semibold text-gray-900">Change Subscription Plan</h3>
          <p className="text-sm text-gray-600 mb-4">
            Upgrading {subscription.church_name} from {subscription.tier} to {newTier}
          </p>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                New Tier
              </label>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as any)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="basic">Basic - KES 1,000/month</option>
                <option value="pro">Pro - KES 3,000/month</option>
                <option value="enterprise">Enterprise - KES 8,000/month</option>
              </select>
            </div>
            
            <div className="bg-gray-50 p-3 rounded-md">
              <p className="text-sm font-medium text-gray-900">Price Change</p>
              <p className="text-sm text-gray-600">
                Current: KES {currentPrice.toLocaleString()}/month
              </p>
              <p className="text-sm text-gray-600">
                New: KES {newPrice.toLocaleString()}/month
              </p>
              <p className={`text-sm font-medium ${proratedAmount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {proratedAmount >= 0 ? '+' : ''}KES {proratedAmount.toLocaleString()}
              </p>
            </div>
            
            <div>
              <label htmlFor="upgrade-notes" className="block text-sm font-medium text-gray-700 mb-1">
                Notes (Optional)
              </label>
              <textarea
                id="upgrade-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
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
                Upgrade Subscription
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// Suspend Subscription Modal
interface SuspendModalProps {
  subscription: ChurchSubscription;
  onSuspend: (subscriptionId: string, reason: string, gracePeriodDays?: number) => void;
  onCancel: () => void;
}

function SuspendSubscriptionModal({ subscription, onSuspend, onCancel }: SuspendModalProps) {
  const [reason, setReason] = useState('');
  const [gracePeriodDays, setGracePeriodDays] = useState(7);
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSuspend(subscription.id, reason, gracePeriodDays);
  };
  
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4">
      <div ref={suspendDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="suspend-subscription-title" className="mx-auto my-8 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mt-3">
          <h3 id="suspend-subscription-title" className="mb-4 text-lg font-semibold text-gray-900">Suspend Subscription</h3>
          <p className="text-sm text-gray-600 mb-4">
            Suspending {subscription.church_name} subscription
          </p>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="suspend-reason" className="block text-sm font-medium text-gray-700 mb-1">
                Reason for Suspension
              </label>
              <select
                id="suspend-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Select a reason</option>
                <option value="payment_failure">Payment Failure</option>
                <option value="policy_violation">Policy Violation</option>
                <option value="request_by_church">Request by Church</option>
                <option value="administrative">Administrative</option>
              </select>
            </div>
            
            <div>
              <label htmlFor="grace-period" className="block text-sm font-medium text-gray-700 mb-1">
                Grace Period (Days)
              </label>
              <input
                type="number"
                id="grace-period"
                min="1"
                max="30"
                value={gracePeriodDays}
                onChange={(e) => setGracePeriodDays(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Church access is suspended immediately. The grace period is recorded for follow-up and does not keep the workspace active.
              </p>
            </div>
            
            <div className="bg-yellow-50 p-3 rounded-md">
              <p className="text-sm text-yellow-800">
                <strong>Warning:</strong> The church will lose access to premium features during suspension.
              </p>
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
                className="px-4 py-2 text-sm font-medium text-white bg-yellow-600 rounded-md hover:bg-yellow-700"
              >
                Suspend Subscription
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
// Add Payment Method Modal
function PaymentMethodModal({
  onAdd,
  onCancel,
}: {
  onAdd: (method: Omit<PaymentMethod, 'id' | 'lastUsedAt'>) => Promise<void>;
  onCancel: () => void;
}) {
  const [type, setType] = useState<PaymentMethod['type']>('mpesa');
  const [provider, setProvider] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onAdd({
        type,
        provider: provider.trim() || undefined,
        accountNumber: accountNumber.trim(),
        isDefault,
        isActive: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add payment method');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4">
      <div ref={paymentMethodDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="add-payment-method-title" className="mx-auto my-8 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <h3 id="add-payment-method-title" className="mb-4 text-lg font-semibold text-gray-900">Add Payment Method</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="payment-type" className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              id="payment-type"
              value={type}
              onChange={e => setType(e.target.value as PaymentMethod['type'])}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="mpesa">M-PESA</option>
              <option value="bank">Bank</option>
              <option value="card">Card</option>
              <option value="cheque">Cheque</option>
            </select>
          </div>
          <div>
            <label htmlFor="payment-provider" className="block text-sm font-medium text-gray-700 mb-1">Provider</label>
            <input
              id="payment-provider"
              value={provider}
              onChange={e => setProvider(e.target.value)}
              placeholder="e.g. M-PESA, KCB Bank"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label htmlFor="payment-account" className="block text-sm font-medium text-gray-700 mb-1">Account / Phone</label>
            <input
              id="payment-account"
              value={accountNumber}
              onChange={e => setAccountNumber(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={e => setIsDefault(e.target.checked)}
            />
            Set as default payment method
          </label>
          {error && <p role="alert" className="rounded-md bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
          <div className="flex justify-end space-x-3">
            <button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 disabled:opacity-50">{saving ? 'Saving…' : 'Add Payment Method'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SubscriptionManagement;
