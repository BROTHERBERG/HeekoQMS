import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import ReleaseForm from "@/components/forms/ReleaseForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { Releases as ReleasesType } from "@shared/schema";
import { Shield, CheckCircle, XCircle } from "lucide-react";

export default function Releases() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRelease, setEditingRelease] = useState<ReleasesType | null>(null);
  const { toast } = useToast();

  const { data: releases = [], isLoading } = useQuery<ReleasesType[]>({
    queryKey: ["/api/releases"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/releases", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/releases"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Release created successfully",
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
      apiRequest("PUT", `/api/releases/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/releases"] });
      setIsFormOpen(false);
      setEditingRelease(null);
      toast({
        title: "Success",
        description: "Release updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/releases/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/releases"] });
      toast({
        title: "Success", 
        description: "Release deleted successfully",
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
    if (editingRelease) {
      updateMutation.mutate({ id: editingRelease.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (release: ReleasesType) => {
    setEditingRelease(release);
    setIsFormOpen(true);
  };

  const handleDelete = (release: ReleasesType) => {
    if (confirm("Are you sure you want to delete this release?")) {
      deleteMutation.mutate(release.id);
    }
  };

  const columns = [
    {
      key: "version",
      header: "Version",
      sortable: true,
      render: (release: ReleasesType) => (
        <div>
          <div className="font-medium">{release.version}</div>
          <div className="text-sm text-muted-foreground">
            <Badge variant="outline" className="mr-2 capitalize">{release.type}</Badge>
            {formatDate(release.date)}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (release: ReleasesType) => <StatusBadge status={release.status} />,
    },
    {
      key: "qualityGate",
      header: "Quality Gate",
      render: (release: ReleasesType) => (
        <div className="flex items-center space-x-2">
          {release.qualityGate ? (
            <>
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-green-600 font-medium">PASSED</span>
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4 text-red-600" />
              <span className="text-red-600 font-medium">FAILED</span>
            </>
          )}
        </div>
      ),
    },
    {
      key: "approvedBy",
      header: "Approved By",
      render: (release: ReleasesType) => (
        release.approvedAt ? (
          <div>
            <div className="text-sm">Approved</div>
            <div className="text-xs text-muted-foreground">
              {formatDate(release.approvedAt)}
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">Not approved</span>
        )
      ),
    },
  ];

  // Group releases by status
  const groupedReleases = {
    Build: releases.filter((r: ReleasesType) => r.status === "Build"),
    QA: releases.filter((r: ReleasesType) => r.status === "QA"),
    Approved: releases.filter((r: ReleasesType) => r.status === "Approved"),
    Live: releases.filter((r: ReleasesType) => r.status === "Live"),
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Releases</h1>
          <p className="text-sm text-muted-foreground">Manage software releases and quality gates</p>
        </div>
      </div>

      {/* Status Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {Object.entries(groupedReleases).map(([status, releases]) => (
          <Card key={status}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                {status}
                <Badge variant="secondary">{releases.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {releases.length > 0 ? (
                <div className="space-y-1">
                  {releases.slice(0, 3).map((release: ReleasesType) => (
                    <div key={release.id} className="text-sm">
                      <div className="font-medium">{release.version}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(release.date)}
                      </div>
                    </div>
                  ))}
                  {releases.length > 3 && (
                    <div className="text-xs text-muted-foreground">
                      +{releases.length - 3} more
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">No releases</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DataTable
          title="All Releases"
          data={releases}
          columns={columns}
          onAdd={() => {
            setEditingRelease(null);
            setIsFormOpen(true);
          }}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={isLoading}
          addLabel="Create Release"
          emptyMessage="No releases found. Create your first release."
        />

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <ReleaseForm
            initialData={editingRelease || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingRelease(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
