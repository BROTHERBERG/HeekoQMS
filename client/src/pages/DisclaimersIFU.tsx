import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import DisclaimerForm from "@/components/forms/DisclaimerForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { DisclaimersIFU } from "@shared/schema";
import { Download, FileText } from "lucide-react";

export default function DisclaimersIFUPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDisclaimer, setEditingDisclaimer] = useState<DisclaimersIFU | null>(null);
  const { toast } = useToast();

  const { data: disclaimers = [], isLoading } = useQuery<DisclaimersIFU[]>({
    queryKey: ["/api/disclaimers"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/disclaimers", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/disclaimers"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Disclaimer created successfully",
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
      apiRequest("PUT", `/api/disclaimers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/disclaimers"] });
      setIsFormOpen(false);
      setEditingDisclaimer(null);
      toast({
        title: "Success",
        description: "Disclaimer updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/disclaimers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/disclaimers"] });
      toast({
        title: "Success",
        description: "Disclaimer deleted successfully",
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
    if (editingDisclaimer) {
      updateMutation.mutate({ id: editingDisclaimer.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (disclaimer: DisclaimersIFU) => {
    setEditingDisclaimer(disclaimer);
    setIsFormOpen(true);
  };

  const handleDelete = (disclaimer: DisclaimersIFU) => {
    if (confirm("Are you sure you want to delete this disclaimer?")) {
      deleteMutation.mutate(disclaimer.id);
    }
  };

  const handleToggleActive = (disclaimer: DisclaimersIFU) => {
    updateMutation.mutate({
      id: disclaimer.id,
      data: { active: !disclaimer.active }
    });
  };

  const exportActiveDisclaimers = () => {
    const activeDisclaimers = disclaimers.filter((d: DisclaimersIFU) => d.active);
    const exportData = {
      disclaimers: activeDisclaimers.map((d: DisclaimersIFU) => ({
        type: d.type,
        text: d.text,
        version: d.version,
        approvedAt: d.approvedAt
      })),
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `active-disclaimers-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Active disclaimers exported successfully",
    });
  };

  const columns = [
    {
      key: "type",
      header: "Type",
      sortable: true,
      render: (disclaimer: DisclaimersIFU) => (
        <div>
          <div className="font-medium">{disclaimer.type}</div>
          <div className="text-sm text-muted-foreground">
            Version: {disclaimer.version}
          </div>
        </div>
      ),
    },
    {
      key: "text",
      header: "Content",
      render: (disclaimer: DisclaimersIFU) => (
        <div className="max-w-md">
          <div className="text-sm truncate">{disclaimer.text}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {disclaimer.text.length} characters
          </div>
        </div>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (disclaimer: DisclaimersIFU) => (
        <div className="flex items-center space-x-2">
          <Switch
            checked={disclaimer.active ?? false}
            onCheckedChange={() => handleToggleActive(disclaimer)}
            data-testid={`toggle-active-${disclaimer.id}`}
          />
          <StatusBadge status={disclaimer.active ? "Active" : "Inactive"} />
        </div>
      ),
    },
    {
      key: "approvedAt",
      header: "Approved",
      render: (disclaimer: DisclaimersIFU) => (
        disclaimer.approvedAt ? (
          <div>
            <div className="text-sm">Approved</div>
            <div className="text-xs text-muted-foreground">
              {formatDate(disclaimer.approvedAt)}
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">Not approved</span>
        )
      ),
    },
  ];

  const activeCount = disclaimers.filter((d: DisclaimersIFU) => d.active).length;
  const needsReview = disclaimers.filter((d: DisclaimersIFU) => {
    if (!d.approvedAt) return false;
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
    return new Date(d.approvedAt) < twelveMonthsAgo;
  }).length;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Disclaimers & IFU</h1>
          <p className="text-sm text-muted-foreground">
            Manage disclaimers and instructions for use
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button 
            variant="outline"
            onClick={exportActiveDisclaimers}
            data-testid="export-disclaimers"
          >
            <Download className="h-4 w-4 mr-2" />
            Export Active
          </Button>
          <Button 
            onClick={() => {
              setEditingDisclaimer(null);
              setIsFormOpen(true);
            }}
            data-testid="add-disclaimer"
          >
            <FileText className="h-4 w-4 mr-2" />
            Add Disclaimer
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-green-600">{activeCount}</div>
          <div className="text-sm text-muted-foreground">Active Disclaimers</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-gray-600">{disclaimers.length - activeCount}</div>
          <div className="text-sm text-muted-foreground">Inactive Disclaimers</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-orange-600">{needsReview}</div>
          <div className="text-sm text-muted-foreground">Need Review ({'>'}12 months)</div>
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DataTable
          title="All Disclaimers"
          data={disclaimers}
          columns={columns}
          onAdd={() => {
            setEditingDisclaimer(null);
            setIsFormOpen(true);
          }}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={isLoading}
          addLabel="Add Disclaimer"
          emptyMessage="No disclaimers found. Create your first disclaimer."
        />

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DisclaimerForm
            initialData={editingDisclaimer || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingDisclaimer(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
