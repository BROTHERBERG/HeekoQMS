import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import IncidentForm from "@/components/forms/IncidentForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { IncidentsCAPA } from "@shared/schema";
import { Calendar, AlertTriangle, Clock } from "lucide-react";

export default function IncidentsCAPAPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState<IncidentsCAPA | null>(null);
  const [view, setView] = useState<"table" | "calendar">("table");
  const { toast } = useToast();

  const { data: incidents = [], isLoading } = useQuery<IncidentsCAPA[]>({
    queryKey: ["/api/incidents"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/incidents", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Incident/CAPA created successfully",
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
      apiRequest("PUT", `/api/incidents/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      setIsFormOpen(false);
      setEditingIncident(null);
      toast({
        title: "Success",
        description: "Incident/CAPA updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/incidents/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      toast({
        title: "Success",
        description: "Incident/CAPA deleted successfully",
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
    if (editingIncident) {
      updateMutation.mutate({ id: editingIncident.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (incident: IncidentsCAPA) => {
    setEditingIncident(incident);
    setIsFormOpen(true);
  };

  const handleDelete = (incident: IncidentsCAPA) => {
    if (confirm("Are you sure you want to delete this incident/CAPA?")) {
      deleteMutation.mutate(incident.id);
    }
  };

  const isOverdue = (dueDate: string | Date | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const columns = [
    {
      key: "title",
      header: "Incident",
      sortable: true,
      render: (incident: IncidentsCAPA) => (
        <div>
          <div className="font-medium">{incident.title}</div>
          <div className="text-sm text-muted-foreground">
            <Badge variant="outline" className="mr-2">{incident.type}</Badge>
            <Badge 
              variant="outline" 
              className={`mr-2 ${
                incident.severity === "Critical" ? "text-red-600 border-red-600" :
                incident.severity === "Major" ? "text-orange-600 border-orange-600" :
                "text-yellow-600 border-yellow-600"
              }`}
            >
              {incident.severity}
            </Badge>
            Detected: {formatDate(incident.detectedAt)}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (incident: IncidentsCAPA) => <StatusBadge status={incident.status} />,
    },
    {
      key: "dueDate",
      header: "Due Date",
      render: (incident: IncidentsCAPA) => (
        incident.dueDate ? (
          <div className={`flex items-center space-x-2 ${
            isOverdue(incident.dueDate) ? "text-red-600" : ""
          }`}>
            <Calendar className="h-4 w-4" />
            <span>{formatDate(incident.dueDate?.toString() || "")}</span>
            {isOverdue(incident.dueDate) && (
              <Badge variant="destructive" className="text-xs">Overdue</Badge>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">No due date</span>
        )
      ),
    },
    {
      key: "correctiveAction",
      header: "Actions",
      render: (incident: IncidentsCAPA) => (
        <div className="text-sm">
          {incident.correctiveAction && (
            <div className="mb-1">
              <Badge variant="outline" className="text-xs">Corrective</Badge>
            </div>
          )}
          {incident.preventiveAction && (
            <div>
              <Badge variant="outline" className="text-xs">Preventive</Badge>
            </div>
          )}
          {!incident.correctiveAction && !incident.preventiveAction && (
            <span className="text-muted-foreground">No actions defined</span>
          )}
        </div>
      ),
    },
  ];

  // Group incidents by due date for calendar view
  const upcomingIncidents = incidents.filter((incident: IncidentsCAPA) => 
    incident.dueDate && !isOverdue(incident.dueDate) && incident.status !== "Closed"
  );
  const overdueIncidents = incidents.filter((incident: IncidentsCAPA) => 
    incident.dueDate && isOverdue(incident.dueDate) && incident.status !== "Closed"
  );

  const CalendarView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <span>Overdue CAPAs</span>
            <Badge variant="destructive">{overdueIncidents.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {overdueIncidents.length > 0 ? (
            overdueIncidents.map((incident: IncidentsCAPA) => (
              <Card 
                key={incident.id} 
                className="p-3 border-red-200 cursor-pointer hover:bg-red-50"
                onClick={() => handleEdit(incident)}
                data-testid={`overdue-incident-${incident.id}`}
              >
                <div className="font-medium text-sm">{incident.title}</div>
                <div className="text-xs text-red-600 mt-1">
                  Due: {formatDate(incident.dueDate?.toString() || "")} ({incident.severity})
                </div>
                <StatusBadge status={incident.status} className="mt-2" />
              </Card>
            ))
          ) : (
            <div className="text-center text-muted-foreground py-4">
              No overdue CAPAs
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center space-x-2">
            <Clock className="h-5 w-5 text-yellow-600" />
            <span>Upcoming CAPAs</span>
            <Badge variant="secondary">{upcomingIncidents.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcomingIncidents.length > 0 ? (
            upcomingIncidents.map((incident: IncidentsCAPA) => (
              <Card 
                key={incident.id} 
                className="p-3 cursor-pointer hover:bg-accent"
                onClick={() => handleEdit(incident)}
                data-testid={`upcoming-incident-${incident.id}`}
              >
                <div className="font-medium text-sm">{incident.title}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Due: {formatDate(incident.dueDate?.toString() || "")} ({incident.severity})
                </div>
                <StatusBadge status={incident.status} className="mt-2" />
              </Card>
            ))
          ) : (
            <div className="text-center text-muted-foreground py-4">
              No upcoming CAPAs
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Incidents & CAPA</h1>
          <p className="text-sm text-muted-foreground">
            Manage incidents and corrective/preventive actions
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant={view === "table" ? "default" : "outline"}
            onClick={() => setView("table")}
            data-testid="view-table"
          >
            Table
          </Button>
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
            data-testid="view-calendar"
          >
            Calendar
          </Button>
          <Button 
            onClick={() => {
              setEditingIncident(null);
              setIsFormOpen(true);
            }}
            data-testid="add-incident"
          >
            Create CAPA
          </Button>
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        {view === "table" ? (
          <DataTable
            title=""
            data={incidents}
            columns={columns}
            onAdd={() => {
              setEditingIncident(null);
              setIsFormOpen(true);
            }}
            onEdit={handleEdit}
            onDelete={handleDelete}
            isLoading={isLoading}
            addLabel="Create CAPA"
            emptyMessage="No incidents/CAPAs found. Create your first incident report."
          />
        ) : (
          <CalendarView />
        )}

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <IncidentForm
            initialData={editingIncident || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingIncident(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
