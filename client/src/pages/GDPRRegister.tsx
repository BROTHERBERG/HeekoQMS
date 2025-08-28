import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import GDPRRegisterForm from "@/components/forms/GDPRRegisterForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { GDPRRegister, DPIA } from "@shared/schema";
import { Shield, AlertTriangle, CheckCircle, Globe } from "lucide-react";

export default function GDPRRegisterPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGDPR, setEditingGDPR] = useState<GDPRRegister | null>(null);
  const [view, setView] = useState<"gdpr" | "dpia">("gdpr");
  const { toast } = useToast();

  const { data: gdprEntries = [], isLoading: gdprLoading } = useQuery<GDPRRegister[]>({
    queryKey: ["/api/gdpr-register"],
  });

  const { data: dpiaEntries = [], isLoading: dpiaLoading } = useQuery<DPIA[]>({
    queryKey: ["/api/dpia"],
  });

  const createGDPRMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/gdpr-register", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/gdpr-register"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "GDPR register entry created successfully",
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

  const updateGDPRMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      apiRequest("PUT", `/api/gdpr-register/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/gdpr-register"] });
      setIsFormOpen(false);
      setEditingGDPR(null);
      toast({
        title: "Success",
        description: "GDPR register entry updated successfully",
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

  const deleteGDPRMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/gdpr-register/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/gdpr-register"] });
      toast({
        title: "Success",
        description: "GDPR register entry deleted successfully",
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
    if (editingGDPR) {
      updateGDPRMutation.mutate({ id: editingGDPR.id, data });
    } else {
      createGDPRMutation.mutate(data);
    }
  };

  const handleEdit = (entry: GDPRRegister) => {
    setEditingGDPR(entry);
    setIsFormOpen(true);
  };

  const handleDelete = (entry: GDPRRegister) => {
    if (confirm("Are you sure you want to delete this GDPR register entry?")) {
      deleteGDPRMutation.mutate(entry.id);
    }
  };

  const gdprColumns = [
    {
      key: "processingName",
      header: "Processing Activity",
      sortable: true,
      render: (entry: GDPRRegister) => (
        <div>
          <div className="font-medium">{entry.processingName}</div>
          <div className="text-sm text-muted-foreground">
            {entry.purpose ? entry.purpose.slice(0, 50) + "..." : "No purpose specified"}
          </div>
        </div>
      ),
    },
    {
      key: "legalBasis",
      header: "Legal Basis",
      render: (entry: GDPRRegister) => (
        <Badge variant="outline">{entry.legalBasis}</Badge>
      ),
    },
    {
      key: "dataCategories",
      header: "Data Categories",
      render: (entry: GDPRRegister) => (
        <div className="flex flex-wrap gap-1">
          {(entry.dataCategories as string[] || []).map((category: string) => (
            <Badge key={category} variant="secondary" className="text-xs">
              {category}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "transferOutsideEU",
      header: "EU Transfer",
      render: (entry: GDPRRegister) => (
        <div className="flex items-center space-x-2">
          {entry.transferOutsideEU ? (
            <>
              <Globe className="h-4 w-4 text-orange-600" />
              <span className="text-sm text-orange-600">Outside EU</span>
            </>
          ) : (
            <>
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm text-green-600">EU Only</span>
            </>
          )}
        </div>
      ),
    },
    {
      key: "dpiaLink",
      header: "DPIA",
      render: (entry: GDPRRegister) => (
        entry.dpiaLink ? (
          <Button variant="link" size="sm" asChild>
            <a href={entry.dpiaLink} target="_blank" rel="noopener noreferrer">
              View DPIA
            </a>
          </Button>
        ) : (
          <span className="text-muted-foreground">No DPIA</span>
        )
      ),
    },
  ];

  const dpiaColumns = [
    {
      key: "processingName",
      header: "Processing Activity",
      sortable: true,
      render: (entry: DPIA) => (
        <div>
          <div className="font-medium">{entry.processingName}</div>
          <div className="text-sm text-muted-foreground">
            {entry.finality ? entry.finality.slice(0, 50) + "..." : "No finality specified"}
          </div>
        </div>
      ),
    },
    {
      key: "residualRisk",
      header: "Residual Risk",
      render: (entry: DPIA) => (
        entry.residualRisk ? (
          <Badge 
            variant="outline"
            className={
              entry.residualRisk === "High" ? "text-red-600 border-red-600" :
              entry.residualRisk === "Medium" ? "text-yellow-600 border-yellow-600" :
              "text-green-600 border-green-600"
            }
          >
            {entry.residualRisk}
          </Badge>
        ) : (
          <span className="text-muted-foreground">Not assessed</span>
        )
      ),
    },
    {
      key: "signOff",
      header: "Sign-off",
      render: (entry: DPIA) => (
        entry.signOffDate ? (
          <div>
            <div className="text-sm">Signed off</div>
            <div className="text-xs text-muted-foreground">
              {formatDate(entry.signOffDate)}
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">Not signed off</span>
        )
      ),
    },
  ];

  // Analytics
  const outsideEUTransfers = gdprEntries.filter((entry: GDPRRegister) => entry.transferOutsideEU).length;
  const highRiskDPIAs = dpiaEntries.filter((entry: DPIA) => entry.residualRisk === "High").length;
  const completedDPIAs = dpiaEntries.filter((entry: DPIA) => entry.signOffDate).length;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">GDPR & DPIA</h1>
          <p className="text-sm text-muted-foreground">
            Data protection register and impact assessments
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant={view === "gdpr" ? "default" : "outline"}
            onClick={() => setView("gdpr")}
            data-testid="view-gdpr"
          >
            GDPR Register
          </Button>
          <Button
            variant={view === "dpia" ? "default" : "outline"}
            onClick={() => setView("dpia")}
            data-testid="view-dpia"
          >
            DPIA
          </Button>
          {view === "gdpr" && (
            <Button 
              onClick={() => {
                setEditingGDPR(null);
                setIsFormOpen(true);
              }}
              data-testid="add-gdpr"
            >
              Add GDPR Entry
            </Button>
          )}
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">GDPR Entries</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{gdprEntries.length}</div>
            <p className="text-xs text-muted-foreground">Processing activities</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outside EU</CardTitle>
            <Globe className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{outsideEUTransfers}</div>
            <p className="text-xs text-muted-foreground">Data transfers outside EU</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Risk DPIAs</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{highRiskDPIAs}</div>
            <p className="text-xs text-muted-foreground">Requiring attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed DPIAs</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{completedDPIAs}</div>
            <p className="text-xs text-muted-foreground">
              {dpiaEntries.length > 0 ? Math.round((completedDPIAs / dpiaEntries.length) * 100) : 0}% completion
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        {view === "gdpr" ? (
          <DataTable
            title="GDPR Processing Register"
            data={gdprEntries}
            columns={gdprColumns}
            onAdd={() => {
              setEditingGDPR(null);
              setIsFormOpen(true);
            }}
            onEdit={handleEdit}
            onDelete={handleDelete}
            isLoading={gdprLoading}
            addLabel="Add GDPR Entry"
            emptyMessage="No GDPR entries found. Create your first processing activity record."
          />
        ) : (
          <DataTable
            title="Data Protection Impact Assessments"
            data={dpiaEntries}
            columns={dpiaColumns}
            onAdd={() => {}}
            isLoading={dpiaLoading}
            addLabel="Add DPIA"
            emptyMessage="No DPIAs found."
          />
        )}

        {view === "gdpr" && (
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <GDPRRegisterForm
              initialData={editingGDPR || undefined}
              onSubmit={handleSubmit}
              onCancel={() => {
                setIsFormOpen(false);
                setEditingGDPR(null);
              }}
              isSubmitting={createGDPRMutation.isPending || updateGDPRMutation.isPending}
            />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
