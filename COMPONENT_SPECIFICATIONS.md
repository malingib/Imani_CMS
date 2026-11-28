# Component Specifications

## Overview

This document provides detailed specifications for each component that needs to be built or enhanced based on the NexLink theme reference. Each component includes props, styling guidelines, and implementation details.

## 1. Enhanced Header Component

### File: `components/Header.tsx`

#### Props
```typescript
interface HeaderProps {
  user: {
    name: string;
    email: string;
    avatar?: string;
    role: 'admin' | 'member' | 'platform_owner';
  };
  notifications: Array<{
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    message: string;
    timestamp: string;
    read: boolean;
  }>;
  unreadCount: number;
  onSearch: (query: string) => void;
  onNotificationClick: (id: string) => void;
  onThemeToggle: () => void;
  onLogout: () => void;
}
```

#### Features
1. **Search Bar**
   - Full-width search input with icon
   - Autocomplete suggestions
   - Recent searches
   - Search history

2. **User Profile Dropdown**
   - User avatar and name
   - Role indicator
   - Quick links (Profile, Settings, Logout)
   - Theme toggle

3. **Notification Center**
   - Notification badge with count
   - Dropdown with notifications
   - Mark as read functionality
   - Clear all notifications

4. **Theme Toggle**
   - Light/dark mode switch
   - Persistent preference

#### Styling
```css
.header {
  @apply fixed top-0 left-0 right-0 z-50;
  @apply bg-white/90 backdrop-blur-md border-b border-gray-200;
  @apply h-16 flex items-center justify-between px-6;
}

.search-container {
  @apply flex-1 max-w-2xl mx-8;
}

.search-input {
  @apply w-full px-4 py-2 pl-10 rounded-full border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500;
}

.notification-badge {
  @apply absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center;
}
```

#### Implementation
```tsx
export function Header({ 
  user, 
  notifications, 
  unreadCount, 
  onSearch, 
  onNotificationClick, 
  onThemeToggle, 
  onLogout 
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch(query);
  };

  return (
    <header className="header">
      <div className="flex items-center">
        <button className="mr-6 p-2 rounded-lg hover:bg-gray-100">
          <MenuIcon className="h-6 w-6" />
        </button>
        
        <div className="search-container">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearch}
              placeholder="Search..."
              className="search-input"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        <button 
          className="relative p-2 rounded-lg hover:bg-gray-100"
          onClick={() => setShowNotifications(!showNotifications)}
        >
          <BellIcon className="h-6 w-6" />
          {unreadCount > 0 && (
            <span className="notification-badge">{unreadCount}</span>
          )}
        </button>

        <button 
          className="p-2 rounded-lg hover:bg-gray-100"
          onClick={onThemeToggle}
        >
          {theme === 'light' ? <MoonIcon className="h-6 w-6" /> : <SunIcon className="h-6 w-6" />}
        </button>

        <div className="relative">
          <button 
            className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-100"
            onClick={() => setShowUserMenu(!showUserMenu)}
          >
            <img 
              src={user.avatar} 
              alt={user.name} 
              className="h-8 w-8 rounded-full"
            />
            <span className="font-medium">{user.name}</span>
          </button>
          
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200">
              <div className="p-4 border-b border-gray-200">
                <p className="font-medium">{user.name}</p>
                <p className="text-sm text-gray-500">{user.email}</p>
                <span className="inline-block mt-1 px-2 py-1 text-xs bg-teal-100 text-teal-800 rounded-full">
                  {user.role}
                </span>
              </div>
              <div className="py-1">
                <button className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center space-x-2">
                  <UserIcon className="h-4 w-4" />
                  <span>Profile</span>
                </button>
                <button className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center space-x-2">
                  <CogIcon className="h-4 w-4" />
                  <span>Settings</span>
                </button>
                <button className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center space-x-2 text-red-600">
                  <LogoutIcon className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
```

## 2. Enhanced Sidebar Component

### File: `components/Sidebar.tsx`

#### Props
```typescript
interface SidebarProps {
  activeItem: string;
  onNavigate: (item: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  userRole: 'admin' | 'member' | 'platform_owner';
}

interface NavItem {
  id: string;
  title: string;
  icon: React.ReactNode;
  badge?: string;
  children?: NavItem[];
  permission?: string[];
}
```

#### Features
1. **Collapsible Sidebar**
   - Toggle button for collapse/expand
   - Smooth animation
   - Persistent state

2. **Navigation Items**
   - Icon-based navigation
   - Hierarchical structure
   - Active state indicators
   - Permission-based visibility

3. **Quick Actions**
   - Primary action buttons
   - Contextual shortcuts
   - User role-based actions

#### Styling
```css
.sidebar {
  @apply fixed left-0 top-16 bottom-0 w-64 bg-white border-r border-gray-200;
  @apply transition-all duration-300 ease-in-out;
  @apply z-40 overflow-y-auto;
}

.sidebar.collapsed {
  @apply w-16;
}

.nav-item {
  @apply flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50;
  @apply transition-colors duration-200;
}

.nav-item.active {
  @apply bg-teal-50 text-teal-700 border-l-4 border-teal-700;
}

.nav-icon {
  @apply h-5 w-5 flex-shrink-0;
}

.nav-text {
  @apply ml-3 font-medium;
}

.sidebar.collapsed .nav-text {
  @apply hidden;
}
```

#### Implementation
```tsx
const navigationItems: NavItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    icon: <DashboardIcon />,
    permission: ['admin', 'member', 'platform_owner']
  },
  {
    id: 'analytics',
    title: 'Analytics',
    icon: <ChartIcon />,
    permission: ['admin', 'platform_owner']
  },
  {
    id: 'members',
    title: 'Members',
    icon: <UsersIcon />,
    permission: ['admin', 'platform_owner']
  },
  {
    id: 'events',
    title: 'Events',
    icon: <CalendarIcon />,
    permission: ['admin', 'member', 'platform_owner']
  },
  {
    id: 'finance',
    title: 'Finance',
    icon: <DollarIcon />,
    permission: ['admin', 'platform_owner']
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: <CogIcon />,
    permission: ['admin', 'platform_owner']
  }
];

export function Sidebar({ 
  activeItem, 
  onNavigate, 
  isCollapsed, 
  onToggleCollapse, 
  userRole 
}: SidebarProps) {
  const filteredItems = navigationItems.filter(item => 
    !item.permission || item.permission.includes(userRole)
  );

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="p-4 border-b border-gray-200">
        <button 
          onClick={onToggleCollapse}
          className="p-2 rounded-lg hover:bg-gray-100"
        >
          {isCollapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
        </button>
      </div>
      
      <nav className="mt-6">
        {filteredItems.map((item) => (
          <div key={item.id}>
            <button
              onClick={() => onNavigate(item.id)}
              className={`nav-item ${activeItem === item.id ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {!isCollapsed && (
                <span className="nav-text">{item.title}</span>
              )}
              {item.badge && !isCollapsed && (
                <span className="ml-auto px-2 py-1 text-xs bg-teal-100 text-teal-800 rounded-full">
                  {item.badge}
                </span>
              )}
            </button>
          </div>
        ))}
      </nav>
      
      {!isCollapsed && (
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200">
          <button className="w-full px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700">
            Add New Church
          </button>
        </div>
      )}
    </aside>
  );
}
```

## 3. Enhanced Stats Card Component

### File: `components/StatsCard.tsx`

#### Props
```typescript
interface StatsCardProps {
  title: string;
  value: string | number;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    value: string;
    period: string;
  };
  icon: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'outline';
  };
  color?: 'primary' | 'success' | 'warning' | 'danger';
  loading?: boolean;
  className?: string;
}
```

#### Features
1. **Trend Indicator**
   - Visual trend arrow
   - Percentage change
   - Time period reference

2. **Action Button**
   - Contextual action
   - Multiple variants
   - Loading state

3. **Loading State**
   - Skeleton loading
   - Shimmer effect
   - Placeholder content

#### Styling
```css
.stats-card {
  @apply bg-white rounded-xl shadow-sm border border-gray-200 p-6;
  @apply transition-all duration-300 hover:shadow-md hover:border-gray-300;
}

.stats-card.loading {
  @apply opacity-70 pointer-events-none;
}

.stats-value {
  @apply text-2xl font-bold text-gray-900;
}

.stats-trend {
  @apply flex items-center space-x-1 text-sm;
}

.trend-up {
  @apply text-green-600;
}

.trend-down {
  @apply text-red-600;
}

.trend-neutral {
  @apply text-gray-500;
}
```

#### Implementation
```tsx
export function StatsCard({
  title,
  value,
  trend,
  icon,
  action,
  color = 'primary',
  loading = false,
  className = ''
}: StatsCardProps) {
  const colorClasses = {
    primary: 'text-teal-600',
    success: 'text-green-600',
    warning: 'text-yellow-600',
    danger: 'text-red-600'
  };

  if (loading) {
    return (
      <div className={`stats-card loading ${className}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="animate-pulse bg-gray-200 h-6 w-20 rounded"></div>
          <div className="animate-pulse bg-gray-200 h-10 w-10 rounded-full"></div>
        </div>
        <div className="animate-pulse bg-gray-200 h-8 w-16 rounded mb-2"></div>
        <div className="animate-pulse bg-gray-200 h-4 w-32 rounded"></div>
      </div>
    );
  }

  return (
    <div className={`stats-card ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-500">{title}</h3>
        <div className={`${colorClasses[color]} bg-gray-100 p-2 rounded-lg`}>
          {icon}
        </div>
      </div>
      
      <div className="mb-2">
        <p className="stats-value">{value}</p>
        {trend && (
          <div className={`stats-trend ${trend.direction === 'up' ? 'trend-up' : trend.direction === 'down' ? 'trend-down' : 'trend-neutral'}`}>
            {trend.direction === 'up' && <TrendingUpIcon className="h-4 w-4" />}
            {trend.direction === 'down' && <TrendingDownIcon className="h-4 w-4" />}
            <span className="font-medium">{trend.value}</span>
            <span className="text-gray-500">vs {trend.period}</span>
          </div>
        )}
      </div>
      
      {action && (
        <button
          onClick={action.onClick}
          className={`mt-4 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            action.variant === 'primary' 
              ? 'bg-teal-600 text-white hover:bg-teal-700' 
              : action.variant === 'secondary'
              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
```

## 4. Enhanced Chart Component

### File: `components/Chart.tsx`

#### Props
```typescript
interface ChartProps {
  type: 'line' | 'bar' | 'pie' | 'area' | 'donut';
  data: {
    labels: string[];
    datasets: Array<{
      label: string;
      data: number[];
      backgroundColor?: string[];
      borderColor?: string;
      borderWidth?: number;
    }>;
  };
  title: string;
  height?: number;
  options?: {
    responsive?: boolean;
    maintainAspectRatio?: boolean;
    plugins?: {
      legend?: {
        position?: string;
        labels?: {
          usePointStyle?: boolean;
          padding?: number;
        };
      };
      tooltip?: {
        backgroundColor?: string;
        titleColor?: string;
        bodyColor?: string;
        borderColor?: string;
        borderWidth?: number;
        cornerRadius?: number;
      };
    };
    scales?: {
      x?: {
        grid?: {
          display?: boolean;
        };
      };
      y?: {
        grid?: {
          display?: boolean;
        };
        beginAtZero?: boolean;
      };
    };
  };
  onExport?: () => void;
  loading?: boolean;
}

interface ChartData {
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor?: string[];
    borderColor?: string;
    borderWidth?: number;
  }>;
}
```

#### Features
1. **Multiple Chart Types**
   - Line charts for trends
   - Bar charts for comparisons
   - Pie/donut charts for proportions
   - Area charts for cumulative data

2. **Interactive Features**
   - Hover tooltips
   - Click interactions
   - Legend toggle
   - Data point highlighting

3. **Export Functionality**
   - Export to PNG
   - Export to CSV
   - Print functionality

#### Implementation
```tsx
export function Chart({
  type,
  data,
  title,
  height = 300,
  options,
  onExport,
  loading = false
}: ChartProps) {
  const chartRef = useRef<HTMLCanvasElement>(null);
  const [chartInstance, setChartInstance] = useState<Chart | null>(null);

  useEffect(() => {
    if (loading) return;

    const ctx = chartRef.current?.getContext('2d');
    if (!ctx) return;

    // Destroy existing chart instance
    if (chartInstance) {
      chartInstance.destroy();
    }

    // Create new chart
    const newChart = new Chart(ctx, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 20
            }
          },
          tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            titleColor: '#1f2937',
            bodyColor: '#1f2937',
            borderColor: '#e5e7eb',
            borderWidth: 1,
            cornerRadius: 8,
            padding: 12
          }
        },
        ...options
      }
    });

    setChartInstance(newChart);

    return () => {
      newChart.destroy();
    };
  }, [type, data, options, loading]);

  const handleExport = () => {
    if (chartInstance) {
      const link = document.createElement('a');
      link.download = `${title}-chart.png`;
      link.href = chartInstance.toBase64Image();
      link.click();
    }
    onExport?.();
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold mb-4">{title}</h3>
        <div className="animate-pulse bg-gray-200 rounded" style={{ height }}></div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        {onExport && (
          <button
            onClick={handleExport}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
          >
            <DownloadIcon className="h-5 w-5" />
          </button>
        )}
      </div>
      <div style={{ height }}>
        <canvas ref={chartRef} />
      </div>
    </div>
  );
}
```

## 5. Enhanced Activity Timeline Component

### File: `components/ActivityTimeline.tsx`

#### Props
```typescript
interface ActivityTimelineProps {
  activities: Array<{
    id: string;
    type: 'member' | 'event' | 'finance' | 'system';
    title: string;
    description: string;
    timestamp: string;
    user?: {
      name: string;
      avatar?: string;
    };
    action?: {
      label: string;
      onClick: () => void;
    };
  }>;
  filter?: string;
  onFilterChange?: (type: string) => void;
  loading?: boolean;
}

interface ActivityItem {
  id: string;
  type: 'member' | 'event' | 'finance' | 'system';
  title: string;
  description: string;
  timestamp: string;
  user?: {
    name: string;
    avatar?: string;
  };
  action?: {
    label: string;
    onClick: () => void;
  };
}
```

#### Features
1. **Timeline Display**
   - Chronological order
   - Visual timeline
   - Activity type indicators

2. **Filtering**
   - Activity type filters
   - Date range filtering
   - User filtering

3. **Interactive Elements**
   - Expandable details
   - Quick actions
   - User avatars

#### Styling
```css
.timeline {
  @apply relative;
}

.timeline::before {
  @apply absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200;
}

.timeline-item {
  @apply relative pl-16 pb-8;
}

.timeline-item::before {
  @apply absolute left-6 top-4 w-4 h-4 bg-white border-4 border-teal-500 rounded-full;
}

.activity-icon {
  @apply absolute left-0 top-0 w-12 h-12 rounded-full flex items-center justify-center;
}

.activity-icon.member {
  @apply bg-blue-100 text-blue-600;
}

.activity-icon.event {
  @apply bg-purple-100 text-purple-600;
}

.activity-icon.finance {
  @apply bg-green-100 text-green-600;
}

.activity-icon.system {
  @apply bg-gray-100 text-gray-600;
}
```

#### Implementation
```tsx
export function ActivityTimeline({
  activities,
  filter,
  onFilterChange,
  loading = false
}: ActivityTimelineProps) {
  const filteredActivities = filter 
    ? activities.filter(activity => activity.type === filter)
    : activities;

  const activityTypeIcons = {
    member: <UserIcon className="h-6 w-6" />,
    event: <CalendarIcon className="h-6 w-6" />,
    finance: <DollarIcon className="h-6 w-6" />,
    system: <CogIcon className="h-6 w-6" />
  };

  const activityTypeColors = {
    member: 'bg-blue-100 text-blue-600',
    event: 'bg-purple-100 text-purple-600',
    finance: 'bg-green-100 text-green-600',
    system: 'bg-gray-100 text-gray-600'
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold mb-4">Recent Activities</h3>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="h-16 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">Recent Activities</h3>
        <div className="flex space-x-2">
          {['all', 'member', 'event', 'finance', 'system'].map((type) => (
            <button
              key={type}
              onClick={() => onFilterChange?.(type)}
              className={`px-3 py-1 text-sm rounded-full transition-colors ${
                filter === type 
                  ? 'bg-teal-600 text-white' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>
      </div>
      
      <div className="timeline">
        {filteredActivities.map((activity, index) => (
          <div key={activity.id} className="timeline-item">
            <div className={`activity-icon ${activityTypeColors[activity.type]}`}>
              {activityTypeIcons[activity.type]}
            </div>
            
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <h4 className="font-medium text-gray-900">{activity.title}</h4>
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-600 rounded-full">
                      {activity.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{activity.description}</p>
                  <div className="flex items-center space-x-2 text-xs text-gray-500">
                    <span>{formatDate(activity.timestamp)}</span>
                    {activity.user && (
                      <>
                        <span>•</span>
                        <span className="flex items-center space-x-1">
                          <img 
                            src={activity.user.avatar} 
                            alt={activity.user.name}
                            className="h-4 w-4 rounded-full"
                          />
                          <span>{activity.user.name}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
                
                {activity.action && (
                  <button
                    onClick={activity.action.onClick}
                    className="ml-4 px-3 py-1 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700"
                  >
                    {activity.action.label}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## 6. Enhanced Data Table Component

### File: `components/DataTable.tsx`

#### Props
```typescript
interface DataTableProps<T> {
  data: T[];
  columns: Array<{
    key: keyof T;
    title: string;
    render?: (value: any, row: T) => React.ReactNode;
    sortable?: boolean;
    width?: string;
  }>;
  onSort?: (column: keyof T, direction: 'asc' | 'desc') => void;
  onFilter?: (filters: Record<string, any>) => void;
  onSelect?: (selected: T[]) => void;
  selectedItems?: T[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
  loading?: boolean;
  emptyMessage?: string;
}

interface TableFilter {
  key: string;
  value: any;
  operator?: 'eq' | 'ne' | 'gt' | 'lt' | 'contains';
}
```

#### Features
1. **Sorting & Filtering**
   - Column sorting
   - Advanced filtering
   - Search functionality

2. **Selection**
   - Row selection
   - Bulk selection
   - Select all functionality

3. **Pagination**
   - Page navigation
   - Page size selection
   - Total count display

4. **Actions**
   - Row actions
   - Bulk actions
   - Context menu

#### Styling
```css
.data-table {
  @apply bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden;
}

.table-header {
  @apply bg-gray-50 border-b border-gray-200;
}

.table-body {
  @apply divide-y divide-gray-200;
}

.table-row {
  @apply transition-colors hover:bg-gray-50;
}

.table-row.selected {
  @apply bg-blue-50;
}

.table-cell {
  @apply px-6 py-4;
}

.table-sort-icon {
  @apply ml-1 text-gray-400;
}

.table-sort-icon.active {
  @apply text-teal-600;
}

.table-pagination {
  @apply bg-white border-t border-gray-200 px-6 py-4;
}
```

#### Implementation
```tsx
export function DataTable<T>({
  data,
  columns,
  onSort,
  onFilter,
  onSelect,
  selectedItems = [],
  pagination,
  loading = false,
  emptyMessage = 'No data available'
}: DataTableProps<T>) {
  const [sortColumn, setSortColumn] = useState<keyof T | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [selectAll, setSelectAll] = useState(false);

  useEffect(() => {
    setSelectAll(selectedItems.length === data.length && data.length > 0);
  }, [selectedItems, data]);

  const handleSort = (column: keyof T) => {
    const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
    setSortColumn(column);
    setSortDirection(direction);
    onSort?.(column, direction);
  };

  const handleSelect = (item: T) => {
    const isSelected = selectedItems.some(selected => selected === item);
    const newSelected = isSelected 
      ? selectedItems.filter(selected => selected !== item)
      : [...selectedItems, item];
    
    onSelect?.(newSelected);
  };

  const handleSelectAll = () => {
    if (selectAll) {
      onSelect?.([]);
    } else {
      onSelect?.(data);
    }
  };

  const renderValue = (value: any, row: T, column: any) => {
    if (column.render) {
      return column.render(value, row);
    }
    return value;
  };

  if (loading) {
    return (
      <div className="data-table">
        <div className="animate-pulse bg-gray-50 h-12"></div>
        <div className="table-body">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="table-row">
              {columns.map((column, index) => (
                <div key={index} className="table-cell">
                  <div className="animate-pulse bg-gray-200 h-4 rounded"></div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="data-table">
      <div className="table-header">
        <div className="flex items-center">
          {onSelect && (
            <input
              type="checkbox"
              checked={selectAll}
              onChange={handleSelectAll}
              className="mr-4 h-4 w-4 text-teal-600 rounded"
            />
          )}
          {columns.map((column, index) => (
            <div
              key={index}
              className={`flex-1 flex items-center ${
                column.sortable ? 'cursor-pointer hover:bg-gray-100' : ''
              }`}
              style={{ width: column.width }}
              onClick={() => column.sortable && handleSort(column.key)}
            >
              <span className="font-medium text-gray-900">
                {column.title}
              </span>
              {column.sortable && (
                <span className={`table-sort-icon ${sortColumn === column.key ? 'active' : ''}`}>
                  {sortDirection === 'asc' ? <SortAscIcon /> : <SortDescIcon />}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      
      <div className="table-body">
        {data.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-gray-500">{emptyMessage}</p>
          </div>
        ) : (
          data.map((row, rowIndex) => (
            <div key={rowIndex} className={`table-row ${selectedItems.includes(row) ? 'selected' : ''}`}>
              {columns.map((column, colIndex) => (
                <div key={colIndex} className="table-cell">
                  {renderValue(row[column.key], row, column)}
                </div>
              ))}
            </div>
          ))
        )}
      </div>
      
      {pagination && (
        <div className="table-pagination">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Showing {pagination.page * pagination.pageSize - pagination.pageSize + 1} to{' '}
              {Math.min(pagination.page * pagination.pageSize, pagination.total)} of{' '}
              {pagination.total} results
            </div>
            <div className="flex items-center space-x-2">
              <select
                value={pagination.pageSize}
                onChange={(e) => pagination.onPageSizeChange(Number(e.target.value))}
                className="border border-gray-300 rounded px-2 py-1 text-sm"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => pagination.onPageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm">
                  Page {pagination.page} of {Math.ceil(pagination.total / pagination.pageSize)}
                </span>
                <button
                  onClick={() => pagination.onPageChange(pagination.page + 1)}
                  disabled={pagination.page >= Math.ceil(pagination.total / pagination.pageSize)}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

## 7. Enhanced Notification Center Component

### File: `components/NotificationCenter.tsx`

#### Props
```typescript
interface NotificationCenterProps {
  notifications: Array<{
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    timestamp: string;
    read: boolean;
    action?: {
      label: string;
      onClick: () => void;
    };
  }>;
  onMarkAsRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  unreadCount: number;
  loading?: boolean;
}

interface NotificationItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
}
```

#### Features
1. **Notification Types**
   - Different visual styles for each type
   - Icons for quick identification
   - Color-coded indicators

2. **Notification Management**
   - Mark as read/unread
   - Dismiss notifications
   - Clear all notifications
   - Filter by type

3. **Interactive Elements**
   - Click to view details
   - Action buttons
   - Timestamp formatting
   - Relative time display

#### Styling
```css
.notification-center {
  @apply bg-white rounded-xl shadow-lg border border-gray-200;
  @apply w-full max-w-md;
}

.notification-header {
  @apply px-6 py-4 border-b border-gray-200;
}

.notification-item {
  @apply px-6 py-4 border-b border-gray-100 hover:bg-gray-50;
  @apply transition-colors duration-200;
}

.notification-item.unread {
  @apply bg-blue-50;
}

.notification-icon {
  @apply flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center;
}

.notification-icon.info {
  @apply bg-blue-100 text-blue-600;
}

.notification-icon.success {
  @apply bg-green-100 text-green-600;
}

.notification-icon.warning {
  @apply bg-yellow-100 text-yellow-600;
}

.notification-icon.error {
  @apply bg-red-100 text-red-600;
}

.notification-badge {
  @apply absolute top-1 right-1 w-2 h-2 bg-blue-600 rounded-full;
}
```

#### Implementation
```tsx
export function NotificationCenter({
  notifications,
  onMarkAsRead,
  onDismiss,
  onClearAll,
  unreadCount,
  loading = false
}: NotificationCenterProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'info' | 'success' | 'warning' | 'error'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !notification.read;
    return notification.type === filter;
  });

  const notificationTypeIcons = {
    info: <InfoIcon className="h-5 w-5" />,
    success: <CheckCircleIcon className="h-5 w-5" />,
    warning: <ExclamationTriangleIcon className="h-5 w-5" />,
    error: <XCircleIcon className="h-5 w-5" />
  };

  const notificationTypeColors = {
    info: 'bg-blue-100 text-blue-600',
    success: 'bg-green-100 text-green-600',
    warning: 'bg-yellow-100 text-yellow-600',
    error: 'bg-red-100 text-red-600'
  };

  if (loading) {
    return (
      <div className="notification-center">
        <div className="animate-pulse bg-gray-200 h-16"></div>
        <div className="divide-y divide-gray-200">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="h-20 bg-gray-200"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="notification-center">
      <div className="notification-header">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Notifications</h3>
          <div className="flex items-center space-x-3">
            {unreadCount > 0 && (
              <span className="bg-blue-600 text-white text-xs px-2 py-1 rounded-full">
                {unreadCount} unread
              </span>
            )}
            <button
              onClick={onClearAll}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Clear all
            </button>
          </div>
        </div>
        
        <div className="flex space-x-2 mt-4">
          {['all', 'unread', 'info', 'success', 'warning', 'error'].map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type as any)}
              className={`px-3 py-1 text-sm rounded-full transition-colors ${
                filter === type 
                  ? 'bg-teal-600 text-white' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>
      </div>
      
      <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
        {filteredNotifications.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-gray-500">No notifications</p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div 
              key={notification.id} 
              className={`notification-item ${!notification.read ? 'unread' : ''}`}
            >
              <div className="flex items-start space-x-4">
                <div className={`notification-icon ${notificationTypeColors[notification.type]}`}>
                  {notificationTypeIcons[notification.type]}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900">{notification.title}</h4>
                      <p className="text-sm text-gray-600 mt-1">{notification.message}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        {formatRelativeTime(notification.timestamp)}
                      </p>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {!notification.read && (
                        <span className="notification-badge"></span>
                      )}
                      <button
                        onClick={() => onDismiss(notification.id)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  
                  {notification.action && (
                    <div className="mt-3">
                      <button
                        onClick={notification.action.onClick}
                        className="text-sm bg-teal-600 text-white px-3 py-1 rounded-lg hover:bg-teal-700"
                      >
                        {notification.action.label}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
```

## Conclusion

These component specifications provide a comprehensive foundation for building out the enhanced dashboard system based on the NexLink theme reference. Each component includes detailed props, styling guidelines, and implementation examples to ensure consistency and quality across the application. The components are designed to be modular, reusable, and easily maintainable while providing a modern, user-friendly interface.