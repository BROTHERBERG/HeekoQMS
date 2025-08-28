import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import AdvisoryMeetingForm from "@/components/forms/AdvisoryMeetingForm";
import { apiRequest, formatDate } from "@/lib/api";
import { AdvisoryMeetings } from "@shared/schema";
import { Calendar, Users, FileText, ExternalLink } from "lucide-react";

export default function AdvisoryBoardPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<AdvisoryMeetings | null>(null);
  const { toast } = useToast();

  const { data: meetings = [], isLoading } = useQuery<AdvisoryMeetings[]>({
    queryKey: ["/api/advisory-meetings"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/advisory-meetings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/advisory-meetings"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Advisory meeting created successfully",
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
      apiRequest("PUT", `/api/advisory-meetings/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/advisory-meetings"] });
      setIsFormOpen(false);
      setEditingMeeting(null);
      toast({
        title: "Success",
        description: "Advisory meeting updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/advisory-meetings/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/advisory-meetings"] });
      toast({
        title: "Success",
        description: "Advisory meeting deleted successfully",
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
    if (editingMeeting) {
      updateMutation.mutate({ id: editingMeeting.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (meeting: AdvisoryMeetings) => {
    // Convert date to string format for form
    const meetingWithStringDate = {
      ...meeting,
      date: meeting.date instanceof Date ? meeting.date.toISOString().split('T')[0] : meeting.date.toString().split('T')[0]
    };
    setEditingMeeting(meetingWithStringDate as AdvisoryMeetings);
    setIsFormOpen(true);
  };

  const handleDelete = (meeting: AdvisoryMeetings) => {
    if (confirm("Are you sure you want to delete this advisory meeting?")) {
      deleteMutation.mutate(meeting.id);
    }
  };

  const columns = [
    {
      key: "date",
      header: "Meeting Date",
      sortable: true,
      render: (meeting: AdvisoryMeetings) => (
        <div>
          <div className="font-medium">{formatDate(meeting.date)}</div>
          <div className="text-sm text-muted-foreground">
            {new Date(meeting.date).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </div>
        </div>
      ),
    },
    {
      key: "participants",
      header: "Participants",
      render: (meeting: AdvisoryMeetings) => (
        meeting.participants ? (
          <div className="text-sm">{meeting.participants.slice(0, 50)}...</div>
        ) : (
          <span className="text-muted-foreground">No participants listed</span>
        )
      ),
    },
    {
      key: "agenda",
      header: "Agenda",
      render: (meeting: AdvisoryMeetings) => (
        meeting.agenda ? (
          <div className="text-sm">{meeting.agenda.slice(0, 80)}...</div>
        ) : (
          <span className="text-muted-foreground">No agenda</span>
        )
      ),
    },
    {
      key: "decisions",
      header: "Decisions",
      render: (meeting: AdvisoryMeetings) => (
        meeting.decisions ? (
          <div className="text-sm">{meeting.decisions.slice(0, 80)}...</div>
        ) : (
          <span className="text-muted-foreground">No decisions recorded</span>
        )
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (meeting: AdvisoryMeetings) => (
        <div className="flex items-center space-x-2">
          {meeting.actionsLinear && (
            <Button variant="link" size="sm" asChild>
              <a href={meeting.actionsLinear} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3 w-3 mr-1" />
                Linear
              </a>
            </Button>
          )}
          {meeting.minutesFile && (
            <Button variant="link" size="sm" asChild>
              <a href={meeting.minutesFile} target="_blank" rel="noopener noreferrer">
                <FileText className="h-3 w-3 mr-1" />
                Minutes
              </a>
            </Button>
          )}
          {!meeting.actionsLinear && !meeting.minutesFile && (
            <span className="text-muted-foreground text-sm">No files</span>
          )}
        </div>
      ),
    },
  ];

  // Get upcoming and recent meetings
  const now = new Date();
  const upcomingMeetings = meetings.filter((m: AdvisoryMeetings) => 
    new Date(m.date) > now
  ).slice(0, 3);
  
  const recentMeetings = meetings.filter((m: AdvisoryMeetings) => 
    new Date(m.date) <= now
  ).slice(0, 3);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Advisory Board</h1>
          <p className="text-sm text-muted-foreground">
            Manage advisory board meetings and decisions
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Meetings</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{meetings.length}</div>
            <p className="text-xs text-muted-foreground">All recorded meetings</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
            <Calendar className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{upcomingMeetings.length}</div>
            <p className="text-xs text-muted-foreground">Scheduled meetings</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Quarter</CardTitle>
            <FileText className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {meetings.filter((m: AdvisoryMeetings) => {
                const meetingDate = new Date(m.date);
                const threeMonthsAgo = new Date();
                threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
                return meetingDate >= threeMonthsAgo;
              }).length}
            </div>
            <p className="text-xs text-muted-foreground">Recent meetings</p>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming and Recent Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <span>Upcoming Meetings</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingMeetings.length > 0 ? (
                upcomingMeetings.map((meeting: AdvisoryMeetings) => (
                  <div 
                    key={meeting.id} 
                    className="p-3 border border-border rounded-lg cursor-pointer hover:bg-accent"
                    onClick={() => handleEdit(meeting)}
                    data-testid={`upcoming-meeting-${meeting.id}`}
                  >
                    <div className="font-medium">{formatDate(meeting.date)}</div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {meeting.agenda ? meeting.agenda.slice(0, 80) + "..." : "No agenda set"}
                    </div>
                    {meeting.participants && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Participants: {meeting.participants.slice(0, 40)}...
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  No upcoming meetings scheduled
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <FileText className="h-5 w-5 text-green-600" />
              <span>Recent Meetings</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentMeetings.length > 0 ? (
                recentMeetings.map((meeting: AdvisoryMeetings) => (
                  <div 
                    key={meeting.id} 
                    className="p-3 border border-border rounded-lg cursor-pointer hover:bg-accent"
                    onClick={() => handleEdit(meeting)}
                    data-testid={`recent-meeting-${meeting.id}`}
                  >
                    <div className="font-medium">{formatDate(meeting.date)}</div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {meeting.decisions ? meeting.decisions.slice(0, 80) + "..." : "No decisions recorded"}
                    </div>
                    <div className="flex items-center space-x-2 mt-2">
                      {meeting.actionsLinear && (
                        <Badge variant="outline" className="text-xs">Linear Actions</Badge>
                      )}
                      {meeting.minutesFile && (
                        <Badge variant="outline" className="text-xs">Minutes Available</Badge>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  No recent meetings found
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DataTable
          title="All Advisory Meetings"
          data={meetings}
          columns={columns}
          onAdd={() => {
            setEditingMeeting(null);
            setIsFormOpen(true);
          }}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={isLoading}
          addLabel="Schedule Meeting"
          emptyMessage="No advisory meetings found. Schedule your first meeting."
        />

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <AdvisoryMeetingForm
            initialData={editingMeeting || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingMeeting(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
