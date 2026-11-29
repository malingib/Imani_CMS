import React, { useState, useEffect } from 'react';
import { BaseButton } from '../lib/shared/BaseButton';
import { BaseInput } from '../lib/shared/BaseInput';
import {
  BaseTable,
  BaseTableBody,
  BaseTableCell,
  BaseTableHead,
  BaseTableHeader,
  BaseTableRow,
} from '../lib/shared/BaseTable';
import {
  BaseCard,
  BaseCardContent,
  BaseCardDescription,
  BaseCardHeader,
  BaseCardTitle,
} from '../lib/shared/BaseCard';
import {
  BaseDialog,
  BaseDialogContent,
  BaseDialogDescription,
  BaseDialogHeader,
  BaseDialogTitle,
  BaseDialogTrigger,
} from '../lib/shared/BaseDialog';
import { BaseBadge } from '../lib/shared/BaseBadge';
import { BaseTextarea } from '../lib/shared/BaseTextarea';
import { 
  Search, 
  CheckCircle, 
  XCircle, 
  Clock, 
  User,
  Mail,
  Phone,
  Building,
  MessageSquare,
} from 'lucide-react';
import { 
  getRegistrationRequests, 
  updateRegistrationStatus,
  deleteRegistrationRequest,
  RegistrationRecord,
  RegistrationStatus,
} from '../lib/self-registration-service';
import { logUserAction } from '../lib/audit-service';

interface RegistrationRequestsDashboardProps {
  userId: string;
  userName: string;
  userEmail: string;
}

export function RegistrationRequestsDashboard({ 
  userId, 
  userName, 
  userEmail 
}: RegistrationRequestsDashboardProps) {
  const [requests, setRequests] = useState<RegistrationRecord[]>([]);
  const [filteredRequests, setFilteredRequests] = useState<RegistrationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RegistrationStatus | 'all'>('all');
  const [selectedRequest, setSelectedRequest] = useState<RegistrationRecord | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Load registration requests
  const loadRequests = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const data = await getRegistrationRequests();
      setRequests(data);
      setFilteredRequests(data);
      setError(null);
    } catch (error) {
      console.error('Failed to load registration requests:', error);
      setError(error instanceof Error ? error.message : 'Unable to load church onboarding requests.');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    
    // Set up periodic refresh
    const interval = setInterval(() => void loadRequests(false), 30000); // Refresh without replacing the current table
    return () => clearInterval(interval);
  }, []);

  // Filter requests based on search and status
  useEffect(() => {
    let filtered = requests;

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(req => req.status === statusFilter);
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(req => 
        req.email.toLowerCase().includes(query) ||
        req.first_name.toLowerCase().includes(query) ||
        req.last_name.toLowerCase().includes(query) ||
        req.church_name?.toLowerCase().includes(query) ||
        req.requested_role?.toLowerCase().includes(query)
      );
    }

    setFilteredRequests(filtered);
  }, [requests, searchQuery, statusFilter]);

  // Handle status change
  const handleStatusChange = async (requestId: string, status: RegistrationStatus, notes?: string) => {
    try {
      await updateRegistrationStatus(requestId, status, notes, userId);
      
      // Log the action
      await logUserAction(
        userId,
        userName,
        userEmail,
        'registration_request_update',
        'registration',
        'registration_request',
        requestId,
        {
          oldValues: { status: selectedRequest?.status },
          newValues: { status, notes },
        }
      );

      // Refresh the list
      setFeedback(`Request ${status} successfully.`);
      await loadRequests(false);
      
      // Close dialog if it's open for this request
      if (selectedRequest?.id === requestId) {
        setIsDialogOpen(false);
        setSelectedRequest(null);
      }
    } catch (error) {
      console.error('Failed to update registration status:', error);
      setError(error instanceof Error ? error.message : 'Unable to update this registration request.');
    }
  };

  // Delete a registration request
  const handleDeleteRequest = async (requestId: string) => {
    if (!confirm('Are you sure you want to delete this registration request?')) {
      return;
    }

    try {
      await deleteRegistrationRequest(requestId);
      
      // Log the action
      await logUserAction(
        userId,
        userName,
        userEmail,
        'registration_request_delete',
        'registration',
        'registration_request',
        requestId
      );

      // Refresh the list
      setFeedback('Registration request deleted.');
      await loadRequests(false);
    } catch (error) {
      console.error('Failed to delete registration request:', error);
      setError(error instanceof Error ? error.message : 'Unable to delete this registration request.');
    }
  };

  // Get status badge color
  const getStatusBadgeColor = (status: RegistrationStatus) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Get status icon
  const getStatusIcon = (status: RegistrationStatus) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4" />;
      case 'approved':
        return <CheckCircle className="h-4 w-4" />;
      case 'rejected':
        return <XCircle className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-y-6">
      <BaseCard>
        <BaseCardHeader>
          <BaseCardTitle>Registration Requests</BaseCardTitle>
          <BaseCardDescription>
            Manage pending registration requests from users
          </BaseCardDescription>
        </BaseCardHeader>
        <BaseCardContent>
          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}
          {feedback && (
            <div role="status" aria-live="polite" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} className="min-h-10 rounded-md px-3 font-semibold hover:bg-emerald-100">Dismiss</button>
            </div>
          )}
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <BaseInput
                  placeholder="Search requests..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as RegistrationStatus | 'all')}
                className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {requests.filter(r => r.status === 'pending').length}
              </div>
              <div className="text-sm text-gray-600">Pending</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {requests.filter(r => r.status === 'approved').length}
              </div>
              <div className="text-sm text-gray-600">Approved</div>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-red-600">
                {requests.filter(r => r.status === 'rejected').length}
              </div>
              <div className="text-sm text-gray-600">Rejected</div>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <BaseTable>
                <BaseTableHeader>
                  <BaseTableRow>
                    <BaseTableHead>Name</BaseTableHead>
                    <BaseTableHead>Email</BaseTableHead>
                    <BaseTableHead>Church</BaseTableHead>
                    <BaseTableHead>Role</BaseTableHead>
                    <BaseTableHead>Status</BaseTableHead>
                    <BaseTableHead>Date</BaseTableHead>
                    <BaseTableHead>Actions</BaseTableHead>
                  </BaseTableRow>
                </BaseTableHeader>
                <BaseTableBody>
                  {filteredRequests.length === 0 ? (
                    <BaseTableRow>
                      <BaseTableCell colSpan={7} className="text-center py-8 text-gray-500">
                        No registration requests found
                      </BaseTableCell>
                    </BaseTableRow>
                  ) : (
                    filteredRequests.map((request) => (
                      <BaseTableRow key={request.id}>
                        <BaseTableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-gray-400" />
                            {request.first_name} {request.last_name}
                          </div>
                        </BaseTableCell>
                        <BaseTableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-gray-400" />
                            {request.email}
                          </div>
                        </BaseTableCell>
                        <BaseTableCell>
                          <div className="flex items-center gap-2">
                            <Building className="h-4 w-4 text-gray-400" />
                            {request.church_name || 'N/A'}
                          </div>
                        </BaseTableCell>
                        <BaseTableCell>{request.requested_role || 'N/A'}</BaseTableCell>
                        <BaseTableCell>
                          <BaseBadge className={getStatusBadgeColor(request.status)}>
                            <div className="flex items-center gap-1">
                              {getStatusIcon(request.status)}
                              {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                            </div>
                          </BaseBadge>
                        </BaseTableCell>
                        <BaseTableCell className="text-sm text-gray-500">
                          {formatDate(request.created_at)}
                        </BaseTableCell>
                        <BaseTableCell>
                          <BaseButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedRequest(request);
                              setAdminNotes(request.admin_notes || '');
                              setIsDialogOpen(true);
                            }}
                          >
                            Review
                          </BaseButton>
                          {isDialogOpen && selectedRequest?.id === request.id && (
                            <BaseDialog>
                              <BaseDialogContent className="max-w-2xl" onClose={() => setIsDialogOpen(false)}>
                              <BaseDialogHeader>
                                <BaseDialogTitle>Review Registration Request</BaseDialogTitle>
                                <BaseDialogDescription>
                                  Review and update the status for this registration request
                                </BaseDialogDescription>
                              </BaseDialogHeader>
                              
                              {selectedRequest && (
                                <div className="space-y-4">
                                  <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                      <strong>Name:</strong> {selectedRequest.first_name} {selectedRequest.last_name}
                                    </div>
                                    <div>
                                      <strong>Email:</strong> {selectedRequest.email}
                                    </div>
                                    <div>
                                      <strong>Phone:</strong> {selectedRequest.phone || 'N/A'}
                                    </div>
                                    <div>
                                      <strong>Church:</strong> {selectedRequest.church_name || 'N/A'}
                                    </div>
                                    <div>
                                      <strong>Requested Role:</strong> {selectedRequest.requested_role || 'N/A'}
                                    </div>
                                    <div>
                                      <strong>Submitted:</strong> {formatDate(selectedRequest.created_at)}
                                    </div>
                                  </div>
                                  
                                  {selectedRequest.message && (
                                    <div>
                                      <strong>Message:</strong>
                                      <p className="mt-1 p-3 bg-gray-50 rounded-md text-sm">
                                        {selectedRequest.message}
                                      </p>
                                    </div>
                                  )}
                                  
                                  {selectedRequest.admin_notes && (
                                    <div>
                                      <strong>Admin Notes:</strong>
                                      <p className="mt-1 p-3 bg-blue-50 rounded-md text-sm">
                                        {selectedRequest.admin_notes}
                                      </p>
                                    </div>
                                  )}
                                  
                                  <div>
                                    <label className="block text-sm font-medium mb-2">
                                      Admin Notes
                                    </label>
                                    <BaseTextarea
                                      value={adminNotes}
                                      onChange={(e) => setAdminNotes(e.target.value)}
                                      placeholder="Add notes about this request..."
                                      rows={3}
                                    />
                                  </div>
                                  
                                  <div className="flex justify-between">
                                    <BaseButton
                                      variant="error"
                                      onClick={() => {
                                        handleDeleteRequest(selectedRequest.id);
                                        setIsDialogOpen(false);
                                      }}
                                    >
                                      Delete Request
                                    </BaseButton>
                                    
                                    <div className="flex gap-2">
                                      <BaseButton
                                        variant="secondary"
                                        onClick={() => {
                                          handleStatusChange(selectedRequest.id, 'rejected', adminNotes);
                                          setIsDialogOpen(false);
                                        }}
                                      >
                                        Reject
                                      </BaseButton>
                                      <BaseButton
                                        onClick={() => {
                                          handleStatusChange(selectedRequest.id, 'approved', adminNotes);
                                          setIsDialogOpen(false);
                                        }}
                                      >
                                        Approve
                                      </BaseButton>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </BaseDialogContent>
                            </BaseDialog>
                          )}
                        </BaseTableCell>
                      </BaseTableRow>
                    ))
                  )}
                </BaseTableBody>
              </BaseTable>
            </div>
          )}
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}

export default RegistrationRequestsDashboard;
