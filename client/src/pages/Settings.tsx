import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import SettingsForm from "@/components/forms/SettingsForm";
import { apiRequest } from "@/lib/api";
import { Settings as SettingsType } from "@shared/schema";
import { Building, User, Phone, Webhook, CheckCircle2, X } from "lucide-react";

export default function Settings() {
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();

  const { data: settings, isLoading } = useQuery<SettingsType>({
    queryKey: ["/api/settings"],
  });

  const { data: intendedUse } = useQuery<any>({
    queryKey: ["/api/intended-use"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Settings created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => 
      apiRequest("PUT", `/api/settings/${settings.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Settings updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateChecklistMutation = useMutation({
    mutationFn: (checklist: any) => 
      apiRequest("PUT", `/api/settings/${settings.id}`, { 
        ceReadinessChecklist: checklist 
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Success",
        description: "Checklist updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: any) => {
    if (settings) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleChecklistToggle = (key: string, value: boolean) => {
    if (!(settings as any)?.ceReadinessChecklist) return;
    
    const currentChecklist = typeof settings.ceReadinessChecklist === 'string' 
      ? JSON.parse(settings.ceReadinessChecklist)
      : settings.ceReadinessChecklist;
    
    const updatedChecklist = {
      ...currentChecklist,
      [key]: value
    };
    
    updateChecklistMutation.mutate(updatedChecklist);
  };

  const checklist = (settings as any)?.ceReadinessChecklist 
    ? typeof settings.ceReadinessChecklist === 'string' 
      ? JSON.parse(settings.ceReadinessChecklist)
      : settings.ceReadinessChecklist
    : {
        intendedUseApproved: false,
        riskAnalysisCompleted: false,
        ifuDisclaimersLive: false,
        vvEvidenceAttached: false,
        pmsCadenceRunning: false,
        gdprConsentScc: false
      };

  const checklistItems = [
    { key: 'intendedUseApproved', label: 'Intended Use approved', icon: CheckCircle2 },
    { key: 'riskAnalysisCompleted', label: 'Initial risk analysis completed', icon: CheckCircle2 },
    { key: 'ifuDisclaimersLive', label: 'IFU/Disclaimers live in app', icon: CheckCircle2 },
    { key: 'vvEvidenceAttached', label: 'V&V evidence attached to latest release', icon: CheckCircle2 },
    { key: 'pmsCadenceRunning', label: 'PMS cadence running', icon: CheckCircle2 },
    { key: 'gdprConsentScc', label: 'GDPR consent + SCC documented', icon: CheckCircle2 },
  ];

  const completedCount = Object.values(checklist).filter(Boolean).length;

  if (isEditing) {
    return (
      <div className="p-6">
        <SettingsForm
          initialData={settings || undefined}
          onSubmit={handleSubmit}
          onCancel={() => setIsEditing(false)}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
        />
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Application configuration and CE readiness
          </p>
        </div>
        <Button 
          onClick={() => setIsEditing(true)}
          data-testid="edit-settings"
        >
          Edit Settings
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Company Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Building className="h-5 w-5" />
              <span>Company Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Company Name</div>
              <div className="text-lg">{(settings as any)?.companyName || "Not configured"}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Address</div>
              <div className="text-sm">{(settings as any)?.companyAddress || "Not configured"}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Logo</div>
              {(settings as any)?.logoUrl ? (
                <div className="flex items-center space-x-2">
                  <img 
                    src={settings.logoUrl} 
                    alt="Company Logo" 
                    className="h-8 w-8 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <span className="text-sm text-muted-foreground">Logo configured</span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">No logo configured</span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* CE Signatory */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <User className="h-5 w-5" />
              <span>CE Declaration Signatory</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Name</div>
              <div className="text-lg">{(settings as any)?.ceSignerName || "Not configured"}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Title</div>
              <div className="text-lg">{(settings as any)?.ceSignerTitle || "Not configured"}</div>
            </div>
          </CardContent>
        </Card>

        {/* Emergency & Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Phone className="h-5 w-5" />
              <span>Emergency & Notifications</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Emergency Numbers</div>
              <div className="text-lg">{(settings as any)?.emergencyNumbers || "15/112"}</div>
            </div>
            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Slack Notifications</span>
                <Badge variant={(settings as any)?.slackWebhook ? "default" : "secondary"}>
                  {(settings as any)?.slackWebhook ? "Configured" : "Not configured"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Email Notifications</span>
                <Badge variant={(settings as any)?.emailWebhook ? "default" : "secondary"}>
                  {(settings as any)?.emailWebhook ? "Configured" : "Not configured"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Webhooks */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Webhook className="h-5 w-5" />
              <span>Integrations</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Slack Webhook</div>
              <div className="text-sm">
                {(settings as any)?.slackWebhook ? (
                  <span className="text-green-600">✓ Configured</span>
                ) : (
                  <span className="text-muted-foreground">Not configured</span>
                )}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Email Webhook</div>
              <div className="text-sm">
                {(settings as any)?.emailWebhook ? (
                  <span className="text-green-600">✓ Configured</span>
                ) : (
                  <span className="text-muted-foreground">Not configured</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CE Readiness Checklist */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>CE Readiness Checklist</CardTitle>
            <div className="flex items-center space-x-2">
              <Badge variant={completedCount === 6 ? "default" : "secondary"}>
                {completedCount}/6 Complete
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {checklistItems.map((item) => {
              const isCompleted = checklist[item.key];
              const Icon = isCompleted ? CheckCircle2 : X;
              
              return (
                <div 
                  key={item.key}
                  className={`flex items-center justify-between p-4 rounded-lg border ${
                    isCompleted 
                      ? "bg-green-50 border-green-200" 
                      : "bg-gray-50 border-gray-200"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon 
                      className={`h-5 w-5 ${
                        isCompleted ? "text-green-600" : "text-gray-400"
                      }`} 
                    />
                    <span className={`text-sm font-medium ${
                      isCompleted ? "text-green-800" : "text-gray-600"
                    }`}>
                      {item.label}
                    </span>
                  </div>
                  <Switch
                    checked={isCompleted}
                    onCheckedChange={(checked) => handleChecklistToggle(item.key, checked)}
                    data-testid={`checklist-toggle-${item.key}`}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* System Information */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>System Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Application Version</div>
              <div className="text-lg">v1.0.0</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Environment</div>
              <div className="text-lg">Production</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Last Updated</div>
              <div className="text-lg">{new Date().toLocaleDateString()}</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
