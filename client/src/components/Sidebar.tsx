import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { 
  ChartPie, 
  AlertTriangle, 
  TestTube, 
  Rocket, 
  Bug, 
  FileText, 
  MessageSquare, 
  Shield, 
  Users, 
  Settings as SettingsIcon,
  LogOut
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "CE Dashboard", href: "/", icon: ChartPie },
  { name: "Risk Register", href: "/risks", icon: AlertTriangle },
  { name: "Tests & Validation", href: "/tests", icon: TestTube },
  { name: "Releases", href: "/releases", icon: Rocket },
  { name: "Incidents & CAPA", href: "/incidents", icon: Bug },
  { name: "Disclaimers & IFU", href: "/disclaimers", icon: FileText },
  { name: "PMS Feedback", href: "/pms", icon: MessageSquare },
  { name: "GDPR & DPIA", href: "/gdpr", icon: Shield },
  { name: "Advisory Board", href: "/advisory", icon: Users },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  return (
    <div className="fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border">
      {/* Logo/Header */}
      <div className="flex items-center justify-center h-16 px-6 border-b border-border">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Shield className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Heeko CE QMS</h1>
            <p className="text-xs text-muted-foreground">Class I Compliance</p>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 px-4 py-4 space-y-2">
        {navigation.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          
          return (
            <Link key={item.name} href={item.href}>
              <a
                className={cn(
                  "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-accent hover:text-accent-foreground"
                )}
                data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <Icon className="w-5 h-5 mr-3" />
                {item.name}
              </a>
            </Link>
          );
        })}
        
        <div className="pt-4 mt-4 border-t border-border">
          <Link href="/settings">
            <a
              className={cn(
                "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors",
                location === "/settings"
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-accent hover:text-accent-foreground"
              )}
              data-testid="nav-settings"
            >
              <SettingsIcon className="w-5 h-5 mr-3" />
              Settings
            </a>
          </Link>
        </div>
      </nav>
      
      {/* User Profile */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border bg-card">
        <div className="flex items-center justify-between space-x-3">
          <div className="flex items-center space-x-3 flex-1 min-w-0">
            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
              <span className="text-xs font-semibold text-primary-foreground">
                {user?.firstName?.[0] || user?.email?.[0] || "U"}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {user?.firstName ? `${user.firstName} ${user.lastName || ''}` : user?.email}
              </p>
              <p className="text-xs text-muted-foreground truncate capitalize">
                {user?.role || 'viewer'} Role
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleLogout}
            data-testid="logout-button"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
