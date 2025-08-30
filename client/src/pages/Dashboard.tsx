import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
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
import { RiskRegister as RiskRegisterType, Releases, Settings, User } from "@shared/schema";
import { isHighPriorityRisk } from "@/lib/riskCalculations";

interface KPIData {
  openHighRisks: number;
  overdueCAPAs: number;
  pendingApprovals: number;
  docsToReview: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  
  // Initialize app on first load
  useEffect(() => {
    apiRequest("GET", "/api/init").catch(console.error);
  }, []);

  const { data: kpis, isLoading: kpisLoading } = useQuery<KPIData>({
    queryKey: ["/api/kpis"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: risks = [] } = useQuery<RiskRegisterType[]>({
    queryKey: ["/api/risks"],
  });

  const { data: releases = [] } = useQuery<Releases[]>({
    queryKey: ["/api/releases"],
  });

  const { data: settings } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  // Get high priority risks (score >= 12 or status = Open)
  const highPriorityRisks = risks.filter((risk) => 
    (risk.initialScore >= 12 || (risk.residualScore && risk.residualScore >= 12)) && risk.status !== "Closed"
  ).slice(0, 2);

  // Get latest release
  const latestRelease = releases[0];

  // CE readiness checklist from settings
  const checklistData = (settings?.ceReadinessChecklist as any) || {
    intendedUseApproved: true,
    riskAnalysisCompleted: true,
    ifuDisclaimersLive: true,
    vvEvidenceAttached: true,
    pmsCadenceRunning: true,
    gdprConsentScc: false
  };
  
  const checklistItems = [
    { label: "Intended Use approved", completed: checklistData.intendedUseApproved },
    { label: "Initial risk analysis completed", completed: checklistData.riskAnalysisCompleted },
    { label: "IFU/Disclaimers live in app", completed: checklistData.ifuDisclaimersLive },
    { label: "V&V evidence attached to latest release", completed: checklistData.vvEvidenceAttached },
    { label: "PMS cadence running", completed: checklistData.pmsCadenceRunning },
    { label: "GDPR consent + SCC documented", completed: checklistData.gdprConsentScc },
  ];

  const completedCount = checklistItems.filter(item => item.completed).length;

  const quickActions = [
    { label: "Add Risk", icon: Plus, href: "/risks" },
    { label: "Log Test", icon: FlaskConical, href: "/tests" },
    { label: "Create CAPA", icon: AlertTriangle, href: "/incidents" },
    { label: "New PMS Feedback", icon: MessageSquare, href: "/pms" },
    { label: "New Disclaimer", icon: FileText, href: "/disclaimers" },
  ];

  const handleTechnicalFileExport = async () => {
    try {
      const response = await apiRequest("GET", "/api/exports/technical-file");
      
      // Create a simple PDF-like text format for now
      let content = `HEEKO CE QMS - TECHNICAL FILE\n`;
      content += `Generated: ${new Date(response.generatedAt).toLocaleString()}\n\n`;
      content += `=== INTENDED USE ===\n`;
      content += `${response.intendedUse?.body || 'Not defined'}\n\n`;
      content += `=== RISK ANALYSIS ===\n`;
      response.risks.forEach((risk: any) => {
        content += `- ${risk.title} (Score: ${risk.residualScore || risk.initialScore}) - ${risk.status}\n`;
      });
      content += `\n=== ACTIVE DISCLAIMERS ===\n`;
      response.disclaimers.forEach((disclaimer: any) => {
        content += `${disclaimer.type}: ${disclaimer.text}\n`;
      });
      
      // Download as text file
      const blob = new Blob([content], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `heeko-technical-file-${new Date().toISOString().split('T')[0]}.txt`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const handleDataExport = async () => {
    try {
      const tables = ['risks', 'test-cases', 'incidents', 'pms-feedback'];
      const exports = await Promise.all(
        tables.map(async (table) => {
          const response = await apiRequest("GET", `/api/exports/csv/${table}`);
          return { table, data: response };
        })
      );

      let content = `HEEKO CE QMS - DATA EXPORT\nGenerated: ${new Date().toLocaleString()}\n\n`;
      
      exports.forEach(({ table, data }) => {
        content += `=== ${table.toUpperCase().replace('-', ' ')} (${data.records} records) ===\n`;
        content += data.csv || 'No data';
        content += '\n\n';
      });

      const blob = new Blob([content], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `heeko-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Data export failed:', error);
    }
  };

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
              <Button 
                variant="outline" 
                data-testid="export-technical-file"
                onClick={handleTechnicalFileExport}
              >
                <FileDown className="mr-2 h-4 w-4" />
                Technical File PDF
              </Button>
              <Button 
                variant="outline" 
                data-testid="export-data"
                onClick={handleDataExport}
              >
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
            value={kpisLoading ? "..." : (kpis?.openHighRisks ?? 0)}
            subtitle="S4+ or P4+ severity"
            icon={<AlertTriangle className="h-6 w-6" />}
            color="destructive"
          />
          
          <KPICard
            title="CAPA Overdue"
            value={kpisLoading ? "..." : (kpis?.overdueCAPAs ?? 0)}
            subtitle="Past due date"
            icon={<Clock className="h-6 w-6" />}
            color="warning"
          />
          
          <KPICard
            title="Pending Approvals"
            value={kpisLoading ? "..." : (kpis?.pendingApprovals ?? 0)}
            subtitle="Releases ready for QA"
            icon={<CheckCircle className="h-6 w-6" />}
            color="default"
          />
          
          <KPICard
            title="Docs to Review"
            value={kpisLoading ? "..." : (kpis?.docsToReview ?? 0)}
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
                      onClick={() => navigate(action.href)}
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
                <Button variant="link" onClick={() => navigate("/risks")}>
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
                <Button variant="link" onClick={() => navigate("/releases")}>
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
