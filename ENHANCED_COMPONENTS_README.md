# Enhanced Components Documentation

This document provides comprehensive documentation for all the enhanced dashboard components built based on the NexLink theme reference.

## Overview

The enhanced components package provides a modern, feature-rich UI system for the Imani CMS dashboard. These components incorporate design patterns from the NexLink theme while maintaining the teal/brass color scheme of the Imani brand.

## Components

### 1. Header Component

**File:** `components/Header.tsx`

A modern header component with search, notifications, user profile dropdown, and theme toggle functionality.

#### Features
- Global search with autocomplete and recent searches
- Notification center with badge and dropdown
- User profile dropdown with quick actions
- Theme toggle (light/dark mode)
- Responsive design

#### Props
```typescript
interface HeaderProps {
  user?: User;
  notifications?: Array<{
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    message: string;
    timestamp: string;
    read: boolean;
  }>;
  unreadCount?: number;
  onSearch?: (query: string) => void;
  onNotificationClick?: (id: string) => void;
  onThemeToggle?: () => void;
  onLogout?: () => void;
}
```

#### Usage
```tsx
import { Header } from './components';

<Header
  user={currentUser}
  notifications={notifications}
  unreadCount={unreadCount}
  onSearch={handleSearch}
  onNotificationClick={handleNotificationClick}
  onThemeToggle={handleThemeToggle}
  onLogout={handleLogout}
/>
```

### 2. Sidebar Component

**File:** `components/Sidebar.tsx`

A collapsible sidebar navigation with icon-based menu items and quick actions.

#### Features
- Collapsible design with smooth animations
- Icon-based navigation with active states
- Role-based menu visibility
- Quick action buttons
- Responsive design

#### Props
```typescript
interface SidebarProps {
  activeItem: string;
  onNavigate: (item: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  userRole?: 'admin' | 'member' | 'platform_owner';
}
```

#### Usage
```tsx
import { Sidebar } from './components';

<Sidebar
  activeItem="dashboard"
  onNavigate={handleNavigation}
  isCollapsed={sidebarCollapsed}
  onToggleCollapse={handleSidebarToggle}
  userRole="admin"
/>
```

### 3. Stats Card Components

**Files:** `components/StatsCard.tsx`

Enhanced statistics cards with trend indicators, progress bars, and quick actions.

#### Features
- Multiple variants (basic and enhanced)
- Trend indicators with direction and value
- Progress bars with targets
- Quick action buttons
- Loading states
- Responsive design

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

#### Usage
```tsx
import { StatsCard, EnhancedStatsCard } from './components';

// Basic stats card
<StatsCard
  title="Total Members"
  value={67}
  trend={{ direction: 'up', value: '+12%', period: 'last month' }}
  icon={<Users className="h-6 w-6" />}
  color="primary"
/>

// Enhanced stats card with additional features
<EnhancedStatsCard
  title="Total Members"
  value={67}
  trend={{ direction: 'up', value: '+12%', period: 'last month' }}
  icon={<Users className="h-6 w-6" />}
  color="primary"
  description="52 active members"
  progress={52}
  target={67}
  action={{ label: 'View Details', onClick: handleViewDetails }}
/>
```

### 4. Chart Components

**Files:** `components/Chart.tsx`

A comprehensive charting system with multiple chart types and interactive features.

#### Features
- Multiple chart types (line, bar, pie, area, donut)
- Interactive tooltips and legends
- Export functionality
- Responsive design
- Loading states
- Finance-specific formatting

#### Components
- `Chart`: Base component with all features
- `LineChart`: Line chart component
- `BarChart`: Bar chart component
- `PieChart`: Pie chart component
- `AreaChart`: Area chart component
- `FinanceChart`: Finance-specific chart with currency formatting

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
  options?: ChartOptions;
  onExport?: () => void;
  loading?: boolean;
}
```

#### Usage
```tsx
import { LineChart, BarChart, FinanceChart } from './components';

// Line chart
<LineChart
  title="Member Growth"
  data={memberGrowthData}
  height={300}
  onExport={handleExport}
/>

// Bar chart
<BarChart
  title="Event Attendance"
  data={attendanceData}
  height={300}
  onExport={handleExport}
/>

// Finance chart with currency formatting
<FinanceChart
  title="Financial Overview"
  data={financialData}
  height={300}
  currency="USD"
  onExport={handleExport}
/>
```

### 5. Activity Timeline Component

**File:** `components/ActivityTimeline.tsx`

A chronological activity display with filtering, search, and expandable details.

#### Features
- Chronological activity display
- Activity type indicators and filtering
- Search functionality
- Expandable details
- Timestamp formatting
- Quick actions
- Responsive design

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
```

#### Usage
```tsx
import { ActivityTimeline } from './components';

<ActivityTimeline
  activities={activities}
  filter="all"
  onFilterChange={handleFilterChange}
  loading={loading}
/>
```

### 6. Data Table Component

**File:** `components/DataTable.tsx`

A feature-rich data table with sorting, filtering, pagination, and selection.

#### Features
- Sorting and filtering
- Pagination with customizable page sizes
- Row selection and bulk actions
- Search functionality
- Loading states
- Empty states
- Responsive design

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
    className?: string;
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
  searchable?: boolean;
  searchPlaceholder?: string;
}
```

#### Usage
```tsx
import { DataTable } from './components';

<DataTable
  data={members}
  columns={memberColumns}
  onSort={handleSort}
  onSelect={handleSelection}
  pagination={pagination}
  loading={loading}
  searchable={true}
  searchPlaceholder="Search members..."
/>
```

### 7. Notification Center Component

**File:** `components/NotificationCenter.tsx`

A comprehensive notification center with categories, real-time updates, and actions.

#### Features
- Notification categories and filtering
- Mark as read/unread functionality
- Dismiss notifications
- Clear all notifications
- Real-time updates
- Action buttons
- Responsive design

#### Props
```typescript
interface NotificationCenterProps {
  notifications?: Array<{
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
  onMarkAsRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
  onClearAll?: () => void;
  unreadCount?: number;
  loading?: boolean;
}
```

#### Usage
```tsx
import { NotificationCenter, useNotifications } from './components';

// Standalone notification center
<NotificationCenter
  notifications={notifications}
  onMarkAsRead={handleMarkAsRead}
  onDismiss={handleDismiss}
  onClearAll={handleClearAll}
  unreadCount={unreadCount}
  loading={loading}
/>

// Using the notification hook
function MyComponent() {
  const { notifications, loading, markAsRead, dismissNotification, clearAllNotifications } = useNotifications();
  
  return (
    <div>
      {/* Component content */}
    </div>
  );
}
```

## Enhanced Dashboard Components

### 1. Enhanced Client Dashboard

**File:** `components/DashboardEnhanced.tsx`

A comprehensive client dashboard with all enhanced components integrated.

#### Features
- Modern header with search and notifications
- Collapsible sidebar navigation
- Enhanced stats cards with trends and actions
- Interactive charts for data visualization
- Activity timeline with filtering
- Data tables with sorting and pagination
- Quick action buttons
- Responsive design

#### Usage
```tsx
import { DashboardEnhanced } from './components';

<DashboardEnhanced churchId={churchId} />
```

### 2. Enhanced Platform Dashboard

**File:** `components/PlatformDashboardEnhanced.tsx`

A comprehensive platform dashboard for managing multiple churches.

#### Features
- Platform-wide statistics
- Church registry with advanced filtering
- Revenue and analytics charts
- Bulk actions for churches
- Quick access panels
- Responsive design

#### Usage
```tsx
import { PlatformDashboardEnhanced } from './components';

<PlatformDashboardEnhanced />
```

### 3. Enhanced App Routes

**File:** `components/AppRoutesEnhanced.tsx`

An enhanced routing system that integrates all new components.

#### Features
- Enhanced header and sidebar
- Notification system integration
- Error boundaries
- Loading states
- Responsive layout

#### Usage
```tsx
import { AppRoutesEnhanced } from './components';

function App() {
  return <AppRoutesEnhanced />;
}
```

### 4. Dashboard Demo

**File:** `components/DashboardDemo.tsx`

A demo component showcasing all enhanced features in a single view.

#### Features
- Complete dashboard demonstration
- Interactive examples
- Mock data for testing
- All components integrated

#### Usage
```tsx
import { DashboardDemo } from './components';

function DemoPage() {
  return <DashboardDemo />;
}
```

## Styling and Theming

### Color Scheme
The enhanced components use a modern color palette based on the Imani teal/brass scheme:

- **Primary**: Teal (#0d9488)
- **Success**: Green (#10b981)
- **Warning**: Yellow (#f59e0b)
- **Error**: Red (#ef4444)
- **Background**: Gray variants
- **Text**: Dark gray variants

### CSS Variables
The components use CSS custom properties for consistent theming:

```css
:root {
  --color-primary: #0d9488;
  --color-success: #10b981;
  --color-warning: #f59e0b;
  --color-error: #ef4444;
  --color-bg: #f8fafc;
  --color-text: #1e293b;
  --color-border: #e2e8f0;
}
```

### Dark Mode
The components support dark mode through CSS classes:

```tsx
// Toggle dark mode
document.documentElement.classList.add('dark');
document.documentElement.classList.remove('dark');
```

## Integration Guide

### 1. Basic Integration

```tsx
import React from 'react';
import { Header, Sidebar, DashboardEnhanced } from './components';

function App() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeItem="dashboard" onNavigate={() => {}} isCollapsed={false} onToggleCollapse={() => {}} />
      <div className="flex-1 flex flex-col">
        <Header user={currentUser} onSearch={handleSearch} />
        <main className="flex-1 overflow-y-auto">
          <DashboardEnhanced />
        </main>
      </div>
    </div>
  );
}
```

### 2. Advanced Integration

```tsx
import React, { useState } from 'react';
import { Header, Sidebar, DataTable, NotificationCenter } from './components';
import { useNotifications } from './components';

function AdvancedApp() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { notifications, loading, markAsRead } = useNotifications();
  
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar 
        activeItem="dashboard" 
        onNavigate={handleNavigation} 
        isCollapsed={sidebarCollapsed} 
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)} 
      />
      
      <div className="flex-1 flex flex-col">
        <Header 
          user={currentUser}
          notifications={notifications}
          onMarkAsRead={markAsRead}
          onSearch={handleSearch}
        />
        
        <main className="flex-1 overflow-y-auto p-6">
          <DataTable
            data={data}
            columns={columns}
            onSort={handleSort}
            onSelect={handleSelection}
          />
        </main>
      </div>
      
      <NotificationCenter 
        notifications={notifications}
        onMarkAsRead={markAsRead}
        onDismiss={handleDismiss}
        loading={loading}
      />
    </div>
  );
}
```

## Performance Considerations

### 1. Lazy Loading
Components are designed to be lazy-loaded for better performance:

```tsx
const Dashboard = React.lazy(() => import('./components/DashboardEnhanced'));
```

### 2. Memoization
Use React.memo for expensive components:

```tsx
const MemoizedStatsCard = React.memo(StatsCard);
```

### 3. Virtualization
For large data sets, consider virtualization:

```tsx
import { FixedSizeList as List } from 'react-window';

<List height={600} itemCount={data.length} itemSize={35}>
  {Row}
</List>
```

## Accessibility

### 1. ARIA Labels
All components include proper ARIA labels:

```tsx
<button 
  aria-label="Toggle sidebar"
  onClick={toggleSidebar}
>
  <MenuIcon />
</button>
```

### 2. Keyboard Navigation
Components support keyboard navigation:

```tsx
<div 
  tabIndex={0}
  onKeyDown={(e) => {
    if (e.key === 'Enter') handleClick();
  }}
>
  Interactive element
</div>
```

### 3. Focus Management
Proper focus management for modals and dropdowns:

```tsx
useEffect(() => {
  if (isOpen) {
    focusFirstElement();
  }
}, [isOpen]);
```

## Testing

### 1. Unit Testing

```tsx
import { render, screen } from '@testing-library/react';
import { StatsCard } from './components';

test('renders stats card with correct value', () => {
  render(<StatsCard title="Test" value="100" icon={<div />} />);
  expect(screen.getByText('100')).toBeInTheDocument();
});
```

### 2. Integration Testing

```tsx
import { render, screen } from '@testing-library/react';
import { DashboardEnhanced } from './components';

test('dashboard renders all components', () => {
  render(<DashboardEnhanced />);
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
  expect(screen.getByText('Total Members')).toBeInTheDocument();
});
```

## Troubleshooting

### Common Issues

1. **Chart not rendering**
   - Ensure Chart.js is installed
   - Check data format matches expected structure
   - Verify canvas ref is properly attached

2. **Styling issues**
   - Check CSS custom properties
   - Verify dark mode classes
   - Ensure proper z-index for overlays

3. **Performance issues**
   - Enable lazy loading
   - Use memoization for expensive components
   - Consider virtualization for large lists

### Debug Mode

Enable debug mode for detailed logging:

```tsx
// Enable debug mode
localStorage.setItem('debug', 'components:*');

// Disable debug mode
localStorage.removeItem('debug');
```

## Contributing

### 1. Component Guidelines
- Follow the established naming conventions
- Include proper TypeScript types
- Add accessibility features
- Implement responsive design
- Include comprehensive documentation

### 2. Pull Request Process
1. Create a feature branch
2. Make changes with tests
3. Update documentation
4. Submit PR with detailed description

### 3. Code Style
- Use TypeScript for all components
- Follow ESLint configuration
- Use Prettier for formatting
- Include JSDoc comments

## License

This component package is part of the Imani CMS project and is subject to the same license terms.

## Support

For support and questions:
- Check the documentation
- Review existing examples
- Submit issues on GitHub
- Contact the development team