import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import PMSFeedbackForm from "@/components/forms/PMSFeedbackForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { PMSFeedback } from "@shared/schema";
import { TrendingUp, MessageSquare, CheckCircle2, Clock } from "lucide-react";

export default function PMSFeedbackPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFeedback, setEditingFeedback] = useState<PMSFeedback | null>(null);
  const { toast } = useToast();

  const { data: feedback = [], isLoading } = useQuery<PMSFeedback[]>({
    queryKey: ["/api/pms-feedback"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/pms-feedback", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pms-feedback"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "PMS feedback created successfully",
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
      apiRequest("PUT", `/api/pms-feedback/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pms-feedback"] });
      setIsFormOpen(false);
      setEditingFeedback(null);
      toast({
        title: "Success",
        description: "PMS feedback updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/pms-feedback/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pms-feedback"] });
      toast({
        title: "Success",
        description: "PMS feedback deleted successfully",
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
    if (editingFeedback) {
      updateMutation.mutate({ id: editingFeedback.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (feedback: PMSFeedback) => {
    setEditingFeedback(feedback);
    setIsFormOpen(true);
  };

  const handleDelete = (feedback: PMSFeedback) => {
    if (confirm("Are you sure you want to delete this PMS feedback?")) {
      deleteMutation.mutate(feedback.id);
    }
  };

  const columns = [
    {
      key: "feedback",
      header: "Feedback",
      sortable: true,
      render: (item: PMSFeedback) => (
        <div>
          <div className="font-medium mb-1">{item.feedback.slice(0, 100)}...</div>
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <Badge variant="outline">{item.source}</Badge>
            <span>{formatDate(item.date)}</span>
          </div>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action Taken",
      render: (item: PMSFeedback) => (
        item.action ? (
          <div className="text-sm">{item.action.slice(0, 80)}...</div>
        ) : (
          <span className="text-muted-foreground">No action specified</span>
        )
      ),
    },
    {
      key: "done",
      header: "Status",
      render: (item: PMSFeedback) => (
        <div className="flex items-center space-x-2">
          {item.done ? (
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          ) : (
            <Clock className="h-4 w-4 text-yellow-600" />
          )}
          <StatusBadge status={item.done ? "Complete" : "Pending"} />
        </div>
      ),
    },
  ];

  // Analytics
  const totalFeedback = feedback.length;
  const completedActions = feedback.filter((f: PMSFeedback) => f.done).length;
  const pendingActions = totalFeedback - completedActions;
  
  const sourceBreakdown = feedback.reduce((acc: any, f: PMSFeedback) => {
    acc[f.source] = (acc[f.source] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">PMS Feedback</h1>
          <p className="text-sm text-muted-foreground">
            Post-market surveillance feedback and actions
          </p>
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Feedback</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalFeedback}</div>
            <p className="text-xs text-muted-foreground">All feedback items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Actions Complete</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{completedActions}</div>
            <p className="text-xs text-muted-foreground">
              {totalFeedback > 0 ? Math.round((completedActions / totalFeedback) * 100) : 0}% completion rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Actions</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{pendingActions}</div>
            <p className="text-xs text-muted-foreground">Actions required</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Top Source</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Object.keys(sourceBreakdown).length > 0
                ? Object.keys(sourceBreakdown).reduce((a, b) => 
                    sourceBreakdown[a] > sourceBreakdown[b] ? a : b
                  )
                : "N/A"
              }
            </div>
            <p className="text-xs text-muted-foreground">Most feedback source</p>
          </CardContent>
        </Card>
      </div>

      {/* Timeline View */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Recent Feedback Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {feedback.slice(0, 5).map((item: PMSFeedback) => (
              <div key={item.id} className="flex items-start space-x-4 p-3 border border-border rounded-lg">
                <div className={`w-3 h-3 rounded-full mt-1 ${item.done ? 'bg-green-500' : 'bg-yellow-500'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant="outline">{item.source}</Badge>
                    <span className="text-sm text-muted-foreground">{formatDate(item.date)}</span>
                  </div>
                  <p className="text-sm font-medium mb-1">{item.feedback}</p>
                  {item.action && (
                    <p className="text-xs text-muted-foreground">Action: {item.action}</p>
                  )}
                </div>
              </div>
            ))}
            {feedback.length === 0 && (
              <div className="text-center text-muted-foreground py-4">
                No feedback recorded yet
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DataTable
          title="All PMS Feedback"
          data={feedback}
          columns={columns}
          onAdd={() => {
            setEditingFeedback(null);
            setIsFormOpen(true);
          }}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={isLoading}
          addLabel="Add Feedback"
          emptyMessage="No PMS feedback found. Record your first feedback item."
        />

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <PMSFeedbackForm
            initialData={editingFeedback || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingFeedback(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
