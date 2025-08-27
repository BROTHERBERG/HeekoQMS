import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import KPICard from "@/components/KPICard";
import RiskBadge from "@/components/RiskBadge";
import { 
  AlertTriangle, 
  Clock, 
  CheckCircle, 
  FileText, 
  Search,
  FileDown,
  Download,
  Plus,
  FlaskConical,
  MessageSquare,
  ChevronRight,
  Shield
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function Dashboard() {
  const { user } = useAuth();
  
  // Initialize app on first load
  useEffect(() => {
    apiRequest("GET", "/api/init").catch(console.error);
  }, []);

  const { data: kpis, isLoading: kpisLoading } = useQuery({
    queryKey: ["/api/kpis"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: risks = [] } = useQuery({
    queryKey: ["/api/risks"],
  });

  const { data: releases = [] } = useQuery({
    queryKey: ["/api/releases"],
  });

  const { data: settings } = useQuery({
    queryKey: ["/api/settings"],
  });

  // Get high priority risks (score >= 12 or status = Open)
  const highPriorityRisks = risks.filter((risk: any) => 
    (risk.initialScore >= 12 || risk.residualScore >= 12) && risk.status !== "Closed"
  ).slice(0, 2);

  // Get latest release
  const latestRelease = releases[0];

  // Mock CE readiness checklist - in real app this would come from settings
  const checklistItems = [
    { label: "Intended Use approved", completed: true },
    { label: "Initial risk analysis completed", completed: true },
    { label: "IFU/Disclaimers live in app", completed: true },
    { label: "V&V evidence attached to latest release", completed: true },
    { label: "PMS cadence running", completed: true },
    { label: "GDPR consent + SCC documented", completed: false },
  ];

  const completedCount = checklistItems.filter(item => item.completed).length;

  const quickActions = [
    { label: "Add Risk", icon: Plus, href: "/risks" },
    { label: "Log Test", icon: FlaskConical, href: "/tests" },
    { label: "Create CAPA", icon: AlertTriangle, href: "/incidents" },
    { label: "New PMS Feedback", icon: MessageSquare, href: "/pms" },
    { label: "New Disclaimer", icon: FileText, href: "/disclaimers" },
  ];

  return (
    <>
      {/* Header */}
      <header className="bg-card border-b border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">CE Dashboard</h1>
            <p className="text-sm text-muted-foreground">Quality Management System Overview</p>
          </div>
          <div className="flex items-center space-x-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input 
                type="search" 
                placeholder="Global search..." 
                className="pl-10 w-80"
                data-testid="global-search"
              />
            </div>
            {/* Export Actions */}
            <div className="flex space-x-2">
              <Button variant="outline" data-testid="export-technical-file">
                <FileDown className="mr-2 h-4 w-4" />
                Technical File PDF
              </Button>
              <Button variant="outline" data-testid="export-data">
                <Download className="mr-2 h-4 w-4" />
                Data Export
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <main className="p-6">
        {/* KPI Cards Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Open High Risks"
            value={kpisLoading ? "..." : kpis?.openHighRisks || 0}
            subtitle="S4+ or P4+ severity"
            icon={<AlertTriangle className="h-6 w-6" />}
            color="destructive"
          />
          
          <KPICard
            title="CAPA Overdue"
            value={kpisLoading ? "..." : kpis?.overdueCAPAs || 0}
            subtitle="Past due date"
            icon={<Clock className="h-6 w-6" />}
            color="warning"
          />
          
          <KPICard
            title="Pending Approvals"
            value={kpisLoading ? "..." : kpis?.pendingApprovals || 0}
            subtitle="Releases ready for QA"
            icon={<CheckCircle className="h-6 w-6" />}
            color="default"
          />
          
          <KPICard
            title="Docs to Review"
            value={kpisLoading ? "..." : kpis?.docsToReview || 0}
            subtitle="Older than 12 months"
            icon={<FileText className="h-6 w-6" />}
            color="success"
          />
        </div>

        {/* CE Readiness Checklist and Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>CE Readiness Checklist</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {completedCount}/{checklistItems.length} Complete
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {checklistItems.map((item, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      item.completed 
                        ? "bg-green-50 border-green-200" 
                        : "bg-red-50 border-red-200"
                    }`}
                    data-testid={`checklist-item-${index}`}
                  >
                    <div className="flex items-center space-x-3">
                      <CheckCircle 
                        className={`h-5 w-5 ${
                          item.completed ? "text-green-600" : "text-red-600"
                        }`} 
                      />
                      <span className={`text-sm font-medium ${
                        item.completed ? "text-green-800" : "text-red-800"
                      }`}>
                        {item.label}
                      </span>
                    </div>
                    <span className={`text-xs ${
                      item.completed ? "text-green-600" : "text-red-600"
                    }`}>
                      {item.completed ? "Complete" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-3">
                {quickActions.map((action, index) => {
                  const Icon = action.icon;
                  return (
                    <Button
                      key={index}
                      variant="outline"
                      className="flex items-center justify-between p-3 h-auto"
                      onClick={() => window.location.href = action.href}
                      data-testid={`quick-action-${action.label.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <div className="flex items-center space-x-3">
                        <Icon className="h-5 w-5 text-primary" />
                        <span className="text-sm font-medium">{action.label}</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity & Risk Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent High Priority Risks */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>High Priority Risks</CardTitle>
                <Button variant="link" onClick={() => window.location.href = "/risks"}>
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {highPriorityRisks.length > 0 ? (
                  highPriorityRisks.map((risk: any) => (
                    <div 
                      key={risk.id} 
                      className="flex items-center justify-between p-4 border border-border rounded-lg"
                      data-testid={`risk-item-${risk.id}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <RiskBadge 
                            severity={risk.severity} 
                            probability={risk.probability}
                            score={risk.residualScore || risk.initialScore}
                          />
                          <span className="text-sm font-medium text-foreground">
                            {risk.title}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Status: {risk.status}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          risk.acceptable 
                            ? "bg-green-100 text-green-800" 
                            : "bg-red-100 text-red-800"
                        }`}>
                          {risk.acceptable ? "Acceptable" : "Unacceptable"}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground text-center py-4">
                    No high priority risks found
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Latest Release Status */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Latest Release</CardTitle>
                <Button variant="link" onClick={() => window.location.href = "/releases"}>
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {latestRelease ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-semibold text-foreground">
                        {latestRelease.version}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {new Date(latestRelease.date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`text-xs px-3 py-1 rounded-full ${
                        latestRelease.status === "Live" 
                          ? "bg-green-100 text-green-800"
                          : latestRelease.status === "Approved"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-yellow-100 text-yellow-800"
                      }`}>
                        {latestRelease.status}
                      </span>
                      <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </div>
                    </div>
                  </div>
                  
                  {/* Quality Gate Status */}
                  <div className={`border rounded-lg p-4 ${
                    latestRelease.qualityGate 
                      ? "bg-green-50 border-green-200" 
                      : "bg-red-50 border-red-200"
                  }`}>
                    <div className="flex items-center space-x-2 mb-2">
                      <Shield className={`h-5 w-5 ${
                        latestRelease.qualityGate ? "text-green-600" : "text-red-600"
                      }`} />
                      <span className={`text-sm font-medium ${
                        latestRelease.qualityGate ? "text-green-800" : "text-red-800"
                      }`}>
                        Quality Gate: {latestRelease.qualityGate ? "PASSED" : "FAILED"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-muted-foreground">Release Type:</span>
                        <span className="font-medium ml-1 capitalize">{latestRelease.type}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Status:</span>
                        <span className="font-medium ml-1">{latestRelease.status}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">
                  No releases found
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}
