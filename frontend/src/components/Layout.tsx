import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  Bike,
  Building2,
  ChevronRight,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Badge, statusVariant } from '@/components/ui/Primitives'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  inventory: 'My Inventory',
  new: 'Add Vehicle',
  edit: 'Edit Vehicle',
  'network-inventory': 'Network Inventory',
  dealers: 'Dealers',
  inquiries: 'Inquiries',
  transfers: 'Transfers',
  analytics: 'Analytics',
  settings: 'Settings',
  admin: 'Administration',
  'audit-logs': 'Audit Logs',
}

export function Layout() {
  const { dealer, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const isAdmin = dealer?.role === 'SUPER_ADMIN'
  const isVerified = dealer?.role === 'VERIFIED_DEALER'

  const workspaceItems: NavItem[] = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    ...(isVerified
      ? [
          { to: '/inventory', label: 'My Inventory', icon: Bike },
          { to: '/network-inventory', label: 'Network Inventory', icon: Search },
          { to: '/dealers', label: 'Dealers', icon: Building2 },
          { to: '/inquiries', label: 'Inquiries', icon: MessageSquare },
          { to: '/transfers', label: 'Transfers', icon: ArrowLeftRight },
          { to: '/analytics', label: 'Analytics', icon: BarChart3 },
        ]
      : []),
  ]

  const managementItems: NavItem[] = [{ to: '/settings', label: 'Settings', icon: Settings }]

  const adminItems: NavItem[] = isAdmin
    ? [
        { to: '/admin', label: 'System Overview', icon: LayoutDashboard },
        { to: '/admin/dealers', label: 'Dealer Verification', icon: ShieldCheck },
        { to: '/transfers', label: 'All Transfers', icon: ArrowLeftRight },
        { to: '/analytics', label: 'Network Analytics', icon: BarChart3 },
        { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
      ]
    : []

  const segments = location.pathname.split('/').filter(Boolean)

  const renderGroup = (title: string, items: NavItem[], isCollapsed: boolean) => (
    <div className="space-y-1">
      {!isCollapsed && (
        <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin' || item.to === '/inventory'}
            onClick={() => setMobileOpen(false)}
            title={isCollapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                isCollapsed && 'justify-center px-2'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        )
      })}
    </div>
  )

  const SidebarBody = ({ isCollapsed }: { isCollapsed: boolean }) => (
    <div className="flex h-full flex-col justify-between border-r bg-card">
      <div>
        <div className={cn('flex h-14 items-center border-b px-3', isCollapsed ? 'justify-center' : 'justify-between')}>
          <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <BrandLogo variant={isCollapsed ? 'compact' : 'sidebar'} />
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-none">DealerOS</p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">Two-Wheeler Network</p>
              </div>
            )}
          </Link>
        </div>

        <nav className="space-y-5 p-3">
          {!isAdmin && renderGroup('Dealer Workspace', workspaceItems, isCollapsed)}
          {isAdmin && renderGroup('Administration', adminItems, isCollapsed)}
          {renderGroup('Management', managementItems, isCollapsed)}
        </nav>
      </div>

      <div className="border-t p-3">
        {!isCollapsed ? (
          <div className="rounded-md bg-muted/60 p-2.5">
            <p className="truncate text-xs font-semibold text-foreground">{dealer?.dealership_name}</p>
            <div className="mt-1 flex items-center justify-between gap-1">
              <span className="font-mono text-[11px] text-muted-foreground">{dealer?.dealer_id}</span>
              {dealer?.verification_status && (
                <Badge variant={statusVariant(dealer.verification_status)}>{dealer.verification_status}</Badge>
              )}
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <User className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Collapsible Sidebar */}
      <aside className={cn('hidden shrink-0 transition-all duration-200 lg:block', collapsed ? 'w-16' : 'w-60')}>
        <div className="sticky top-0 h-screen">
          <SidebarBody isCollapsed={collapsed} />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 w-64">
            <SidebarBody isCollapsed={false} />
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/95 backdrop-blur px-4 lg:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              type="button"
              className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-muted lg:inline-flex"
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Collapse sidebar"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
              <span className="font-medium text-foreground">DealerOS</span>
              {segments.map((seg, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className={i === segments.length - 1 ? 'font-medium text-foreground' : ''}>
                    {ROUTE_LABELS[seg] || seg}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              title="Back to Landing Page"
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Landing Page</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <span className="hidden sm:inline">{dealer?.dealership_name}</span>
                  <span className="font-mono text-muted-foreground">{dealer?.dealer_id}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>
                  <p className="text-xs font-semibold">{dealer?.owner_name || dealer?.dealership_name}</p>
                  <p className="text-[11px] font-normal text-muted-foreground">{dealer?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/settings')}>
                  <Settings className="h-3.5 w-3.5" /> Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout} className="text-destructive focus:text-destructive">
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
