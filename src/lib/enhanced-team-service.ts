import { supabase } from './supabase';
import { UserRole } from '../../types';

export interface Team {
  id: string;
  name: string;
  description?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
}

export interface TeamMember {
  id: string;
  userId: string;
  teamId: string;
  role: 'leader' | 'member';
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    avatar?: string;
  };
}

export interface Permission {
  id: string;
  name: string;
  description: string;
  module: string;
  action: string;
  resourceType?: string;
}

export interface CustomRole {
  id: string;
  name: string;
  description?: string;
  baseRole: UserRole;
  permissions: Permission[];
  isSystemRole: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamPermission {
  canManageMembers: boolean;
  canManageEvents: boolean;
  canManageFinances: boolean;
  canManageCommunications: boolean;
  canViewReports: boolean;
  canManageTeams: boolean;
  canManageSettings: boolean;
}

export interface TeamAnalytics {
  totalTeams: number;
  totalMembers: number;
  teamGrowth: number;
  activeTeams: number;
  inactiveTeams: number;
}

export interface EnhancedTeamService {
  // Team management
  getTeams(churchId: string): Promise<Team[]>;
  getTeam(teamId: string): Promise<Team | null>;
  createTeam(churchId: string, team: Omit<Team, 'id' | 'createdAt' | 'updatedAt' | 'memberCount'>): Promise<Team>;
  updateTeam(teamId: string, updates: Partial<Team>): Promise<Team>;
  deleteTeam(teamId: string): Promise<void>;
  
  // Team member management
  getTeamMembers(teamId: string): Promise<TeamMember[]>;
  addTeamMember(teamId: string, userId: string, role?: 'leader' | 'member'): Promise<TeamMember>;
  updateTeamMember(teamMemberId: string, role: 'leader' | 'member'): Promise<TeamMember>;
  removeTeamMember(teamMemberId: string): Promise<void>;
  
  // User team assignments
  getUserTeams(userId: string): Promise<TeamMember[]>;
  getUserPermissions(userId: string): Promise<TeamPermission>;
  hasPermission(userId: string, permission: string): Promise<boolean>;
  
  // Role management
  getPermissions(): Promise<Permission[]>;
  getCustomRoles(churchId: string): Promise<CustomRole[]>;
  createCustomRole(churchId: string, role: Omit<CustomRole, 'id' | 'createdAt' | 'updatedAt'>): Promise<CustomRole>;
  updateCustomRole(customRoleId: string, updates: Partial<CustomRole>): Promise<CustomRole>;
  deleteCustomRole(customRoleId: string): Promise<void>;
  
  // Analytics
  getTeamAnalytics(churchId: string): Promise<TeamAnalytics>;
  getTeamActivity(teamId: string, startDate?: string, endDate?: string): Promise<any[]>;
}

export function createEnhancedTeamService() {
  return {
    async getTeams(churchId: string) {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .eq('church_id', churchId)
        .order('name');
      
      if (error) throw new Error(error.message);
      
      // Get member counts for each team
      const teamsWithCounts = await Promise.all(
        (data || []).map(async (team) => {
          const { count } = await supabase
            .from('team_members')
            .select('*', { count: 'exact', head: true })
            .eq('team_id', team.id);
          
          return {
            id: team.id,
            name: team.name,
            description: team.description,
            color: team.color,
            createdAt: team.created_at,
            updatedAt: team.updated_at,
            memberCount: count || 0,
          };
        })
      );
      
      return teamsWithCounts;
    },
    
    async getTeam(teamId: string) {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .eq('id', teamId)
        .single();
      
      if (error) {
        if (error.code === 'PGRST116') return null;
        throw new Error(error.message);
      }
      
      return data;
    },
    
    async createTeam(churchId: string, team: Omit<Team, 'id' | 'createdAt' | 'updatedAt' | 'memberCount'>) {
      const { data, error } = await supabase
        .from('teams')
        .insert({
          ...team,
          church_id: churchId,
        })
        .select()
        .single();
      
      if (error) throw new Error(error.message);
      
      return {
        ...data,
        memberCount: 0,
      };
    },
    
    async updateTeam(teamId: string, updates: Partial<Team>) {
      const { data, error } = await supabase
        .from('teams')
        .update(updates)
        .eq('id', teamId)
        .select()
        .single();
      
      if (error) throw new Error(error.message);
      
      return data;
    },
    
    async deleteTeam(teamId: string) {
      const { error } = await supabase
        .from('teams')
        .delete()
        .eq('id', teamId);
      
      if (error) throw new Error(error.message);
    },
    
    async getTeamMembers(teamId: string) {
      const { data, error } = await supabase.rpc('team_members_directory', {
        p_team_id: teamId,
      });

      if (error) throw new Error(error.message);

      return (data || []).map((member: any) => ({
        id: member.id,
        userId: member.user_id,
        teamId: member.team_id,
        role: member.member_role as 'leader' | 'member',
        joinedAt: member.joined_at,
        user: {
          id: member.user_id,
          name: member.full_name || member.email || 'Staff member',
          email: member.email || '',
          role: (member.app_role || 'STAFF') as UserRole,
        },
      }));
    },
    
    async addTeamMember(teamId: string, userId: string, role: 'leader' | 'member' = 'member') {
      const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('church_id')
        .eq('id', teamId)
        .single();

      if (teamError) throw new Error(teamError.message);

      const { data, error } = await supabase
        .from('team_members')
        .insert({
          church_id: team.church_id,
          team_id: teamId,
          user_id: userId,
          role,
        })
        .select()
        .single();
      
      if (error) throw new Error(error.message);
      
      return {
        id: data.id,
        userId: data.user_id,
        teamId: data.team_id,
        role: data.role,
        joinedAt: data.joined_at,
      };
    },
    
    async updateTeamMember(teamMemberId: string, role: 'leader' | 'member') {
      const { data, error } = await supabase
        .from('team_members')
        .update({ role })
        .eq('id', teamMemberId)
        .select()
        .single();
      
      if (error) throw new Error(error.message);
      
      return {
        id: data.id,
        userId: data.user_id,
        teamId: data.team_id,
        role: data.role,
        joinedAt: data.joined_at,
      };
    },
    
    async removeTeamMember(teamMemberId: string) {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('id', teamMemberId);
      
      if (error) throw new Error(error.message);
    },
    
    async getUserTeams(userId: string) {
      const { data, error } = await supabase
        .from('team_members')
        .select(`
          *,
          team:teams!team_members_team_id_fkey (
            id,
            name,
            description,
            color,
            church_id
          )
        `)
        .eq('user_id', userId);
      
      if (error) throw new Error(error.message);
      
      return (data || []).map(member => ({
        id: member.id,
        userId: member.user_id,
        teamId: member.team_id,
        role: member.role,
        joinedAt: member.joined_at,
        team: member.team,
      }));
    },
    
    async getUserPermissions(userId: string): Promise<TeamPermission> {
      // Get user's role from auth
      const { data: { user }, error } = await supabase.auth.getUser();
      
      if (error || !user) {
        throw new Error('User not authenticated');
      }
      
      const userRole = user.app_metadata?.role || 'MEMBER';
      
      // Base permissions by role
      const basePermissions: Record<UserRole, TeamPermission> = {
        SUPER_ADMIN: {
          canManageMembers: true,
          canManageEvents: true,
          canManageFinances: true,
          canManageCommunications: true,
          canViewReports: true,
          canManageTeams: true,
          canManageSettings: true,
        },
        ADMIN: {
          canManageMembers: true,
          canManageEvents: true,
          canManageFinances: true,
          canManageCommunications: true,
          canViewReports: true,
          canManageTeams: true,
          canManageSettings: true,
        },
        PASTOR: {
          canManageMembers: true,
          canManageEvents: true,
          canManageFinances: false,
          canManageCommunications: true,
          canViewReports: true,
          canManageTeams: false,
          canManageSettings: false,
        },
        TREASURER: {
          canManageMembers: false,
          canManageEvents: false,
          canManageFinances: true,
          canManageCommunications: false,
          canViewReports: true,
          canManageTeams: false,
          canManageSettings: false,
        },
        SECRETARY: {
          canManageMembers: true,
          canManageEvents: true,
          canManageFinances: false,
          canManageCommunications: true,
          canViewReports: true,
          canManageTeams: false,
          canManageSettings: false,
        },
        STAFF: {
          canManageMembers: true,
          canManageEvents: true,
          canManageFinances: false,
          canManageCommunications: false,
          canViewReports: false,
          canManageTeams: false,
          canManageSettings: false,
        },
        MEMBER: {
          canManageMembers: false,
          canManageEvents: false,
          canManageFinances: false,
          canManageCommunications: false,
          canViewReports: false,
          canManageTeams: false,
          canManageSettings: false,
        },
      };
      
      // Check if user is a team leader and enhance permissions
      const userTeams = await this.getUserTeams(userId);
      const isTeamLeader = userTeams.some(tm => tm.role === 'leader');
      
      if (isTeamLeader && userRole !== 'MEMBER') {
        // Team leaders get additional permissions within their teams
        return {
          ...basePermissions[userRole as UserRole],
          canManageMembers: true,
          canManageEvents: true,
        };
      }
      
      return basePermissions[userRole as UserRole];
    },
    
    async hasPermission(userId: string, permission: string): Promise<boolean> {
      const permissions = await this.getUserPermissions(userId);
      return permissions[permission as keyof TeamPermission] || false;
    },
    
    async getPermissions() {
      const { data, error } = await supabase
        .from('permissions')
        .select('*');
      
      if (error) throw new Error(error.message);
      
      return data || [];
    },
    
    async getCustomRoles(churchId: string) {
      const { data, error } = await supabase
        .from('custom_roles')
        .select(`
          *,
          permissions:custom_role_permissions(
            permission_id,
            permissions:permissions(name, description, module, action)
          )
        `)
        .eq('church_id', churchId);
      
      if (error) throw new Error(error.message);
      
      return (data || []).map(role => ({
        id: role.id,
        name: role.name,
        description: role.description,
        baseRole: role.base_role,
        permissions: role.permissions?.map((p: any) => p.permissions) || [],
        isSystemRole: role.is_system_role,
        createdAt: role.created_at,
        updatedAt: role.updated_at,
      }));
    },
    
    async createCustomRole(churchId: string, role: Omit<CustomRole, 'id' | 'createdAt' | 'updatedAt'>) {
      const { data, error } = await supabase
        .from('custom_roles')
        .insert({
          ...role,
          church_id: churchId,
        })
        .select()
        .single();
      
      if (error) throw new Error(error.message);
      
      // Add permissions
      if (role.permissions.length > 0) {
        const permissionInserts = role.permissions.map((permission: Permission) => ({
          custom_role_id: data.id,
          permission_id: permission.id,
        }));
        
        await supabase
          .from('custom_role_permissions')
          .insert(permissionInserts);
      }
      
      return {
        ...data,
        permissions: role.permissions,
      };
    },
    
    async getTeamAnalytics(churchId: string): Promise<TeamAnalytics> {
      const { data: teams } = await supabase
        .from('teams')
        .select('*', { count: 'exact' })
        .eq('church_id', churchId);
      
      const { count: totalMembers } = await supabase
        .from('team_members')
        .select('*', { count: 'exact', head: true })
        .eq('church_id', churchId);
      
      const { data: recentActivity } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('church_id', churchId)
        .gte('timestamp', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
      
      return {
        totalTeams: teams?.length || 0,
        totalMembers: totalMembers || 0,
        teamGrowth: recentActivity?.length || 0,
        activeTeams: teams?.filter(t => t.created_at > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()).length || 0,
        inactiveTeams: teams?.filter(t => t.created_at <= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()).length || 0,
      };
    },
    
    async getTeamActivity(teamId: string, startDate?: string, endDate?: string) {
      const query = supabase
        .from('audit_logs')
        .select('*')
        .eq('metadata->>team_id', teamId);
      
      if (startDate) query.gte('timestamp', startDate);
      if (endDate) query.lte('timestamp', endDate);
      
      const { data, error } = await query.order('timestamp', { ascending: false });
      
      if (error) throw new Error(error.message);
      
      return data || [];
    },
  };
}