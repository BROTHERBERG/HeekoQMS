import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import RiskForm from "@/components/forms/RiskForm";
import RiskBadge from "@/components/RiskBadge";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { formatDate } from "@/lib/api";
import { RiskRegister as RiskRegisterType } from "@shared/schema";
import { isHighPriorityRisk } from "@/lib/riskCalculations";

export default function RiskRegister() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState<RiskRegisterType | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const { toast } = useToast();

  const { data: allRisks = [], isLoading } = useQuery<RiskRegisterType[]>({
    queryKey: ["/api/risks"],
  });

  // Apply filters
  const risks = allRisks.filter((risk: RiskRegisterType) => {
    if (statusFilter && risk.status !== statusFilter) return false;
    if (priorityFilter === "high" && !isHighPriorityRisk(risk.severity, risk.probability, risk.initialScore)) return false;
    return true;
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/risks", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Risk created successfully",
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
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      apiRequest("PUT", `/api/risks/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      setIsFormOpen(false);
      setEditingRisk(null);
      toast({
        title: "Success",
        description: "Risk updated successfully",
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/risks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      toast({
        title: "Success",
        description: "Risk deleted successfully",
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
    if (editingRisk) {
      updateMutation.mutate({ id: editingRisk.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (risk: RiskRegisterType) => {
    setEditingRisk(risk);
    setIsFormOpen(true);
  };

  const handleDelete = (risk: RiskRegisterType) => {
    if (confirm("Are you sure you want to delete this risk?")) {
      deleteMutation.mutate(risk.id);
    }
  };

  const columns = [
    {
      key: "title",
      header: "Risk Title",
      sortable: true,
      render: (risk: RiskRegisterType) => (
        <div>
          <div className="font-medium">{risk.title}</div>
          <div className="text-sm text-muted-foreground">
            Created: {formatDate(risk.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: "initialScore",
      header: "Initial Risk",
      render: (risk: RiskRegisterType) => (
        <RiskBadge 
          severity={risk.severity}
          probability={risk.probability}
          score={risk.initialScore}
        />
      ),
    },
    {
      key: "residualScore",
      header: "Residual Risk",
      render: (risk: RiskRegisterType) => (
        risk.residualScore ? (
          <RiskBadge 
            severity={risk.residualSeverity!}
            probability={risk.residualProbability!}
            score={risk.residualScore}
          />
        ) : (
          <span className="text-muted-foreground">N/A</span>
        )
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (risk: RiskRegisterType) => <StatusBadge status={risk.status} />,
    },
    {
      key: "acceptable",
      header: "Acceptable",
      render: (risk: RiskRegisterType) => (
        <StatusBadge status={risk.acceptable ? "Yes" : "No"} />
      ),
    },
  ];

  return (
    <div className="p-6">
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Risk Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-col space-y-2">
                <label className="text-sm font-medium">Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All statuses</SelectItem>
                    <SelectItem value="Open">Open</SelectItem>
                    <SelectItem value="Mitigated">Mitigated</SelectItem>
                    <SelectItem value="Verified">Verified</SelectItem>
                    <SelectItem value="Closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex flex-col space-y-2">
                <label className="text-sm font-medium">Priority</label>
                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All priorities" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All priorities</SelectItem>
                    <SelectItem value="high">High priority only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-end">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setStatusFilter("");
                    setPriorityFilter("");
                  }}
                >
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <DataTable
          title="Risk Register"
          data={risks}
          columns={columns}
          onAdd={() => {
            setEditingRisk(null);
            setIsFormOpen(true);
          }}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={isLoading}
          addLabel="Add Risk"
          emptyMessage="No risks found. Create your first risk assessment."
        />

        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <RiskForm
            initialData={editingRisk || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingRisk(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
