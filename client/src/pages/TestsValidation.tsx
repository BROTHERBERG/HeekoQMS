import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import DataTable from "@/components/DataTable";
import TestCaseForm from "@/components/forms/TestCaseForm";
import StatusBadge from "@/components/StatusBadge";
import { apiRequest, formatDate } from "@/lib/api";
import { TestCases } from "@shared/schema";
import { CheckCircle, XCircle, Minus } from "lucide-react";

export default function TestsValidation() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<TestCases | null>(null);
  const [view, setView] = useState<"table" | "kanban">("table");
  const { toast } = useToast();

  const { data: testCases = [], isLoading } = useQuery<TestCases[]>({
    queryKey: ["/api/test-cases"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/test-cases", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/test-cases"] });
      setIsFormOpen(false);
      toast({
        title: "Success",
        description: "Test case created successfully",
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
      apiRequest("PUT", `/api/test-cases/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/test-cases"] });
      setIsFormOpen(false);
      setEditingTest(null);
      toast({
        title: "Success",
        description: "Test case updated successfully",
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/test-cases/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/test-cases"] });
      toast({
        title: "Success",
        description: "Test case deleted successfully",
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
    if (editingTest) {
      updateMutation.mutate({ id: editingTest.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (test: TestCases) => {
    // Convert null values to undefined for form compatibility
    const testForForm = {
      ...test,
      steps: test.steps || undefined,
      expected: test.expected || undefined,
      result: test.result || undefined,
      evidence: test.evidence || undefined,
      relatedRequirement: test.relatedRequirement || undefined,
    };
    setEditingTest(testForForm as TestCases);
    setIsFormOpen(true);
  };

  const handleDelete = (test: TestCases) => {
    if (confirm("Are you sure you want to delete this test case?")) {
      deleteMutation.mutate(test.id);
    }
  };

  const columns = [
    {
      key: "title",
      header: "Test Case",
      sortable: true,
      render: (test: TestCases) => (
        <div>
          <div className="font-medium">{test.title}</div>
          <div className="text-sm text-muted-foreground">
            <Badge variant="outline" className="mr-2">{test.type}</Badge>
            {test.testedAt && `Tested: ${formatDate(test.testedAt)}`}
          </div>
        </div>
      ),
    },
    {
      key: "result",
      header: "Result",
      render: (test: TestCases) => (
        test.result ? (
          <div className="flex items-center space-x-2">
            {test.result === "Pass" && <CheckCircle className="h-4 w-4 text-green-600" />}
            {test.result === "Fail" && <XCircle className="h-4 w-4 text-red-600" />}
            {test.result === "N/A" && <Minus className="h-4 w-4 text-gray-600" />}
            <StatusBadge status={test.result} />
          </div>
        ) : (
          <span className="text-muted-foreground">Not tested</span>
        )
      ),
    },
    {
      key: "relatedRequirement",
      header: "Requirement",
      render: (test: TestCases) => (
        test.relatedRequirement ? (
          <span className="text-sm">{test.relatedRequirement}</span>
        ) : (
          <span className="text-muted-foreground">N/A</span>
        )
      ),
    },
    {
      key: "evidence",
      header: "Evidence",
      render: (test: TestCases) => (
        test.evidence ? (
          <Button variant="link" size="sm" asChild>
            <a href={test.evidence} target="_blank" rel="noopener noreferrer">
              View Evidence
            </a>
          </Button>
        ) : (
          <span className="text-muted-foreground">No evidence</span>
        )
      ),
    },
  ];

  // Group tests by result for kanban view
  const groupedTests = {
    Pass: testCases.filter((t: TestCases) => t.result === "Pass"),
    Fail: testCases.filter((t: TestCases) => t.result === "Fail"),
    "N/A": testCases.filter((t: TestCases) => t.result === "N/A"),
    "Not Tested": testCases.filter((t: TestCases) => !t.result),
  };

  const KanbanView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {Object.entries(groupedTests).map(([result, tests]) => (
        <Card key={result} className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              {result}
              <Badge variant="secondary">{tests.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tests.map((test: TestCases) => (
              <Card 
                key={test.id} 
                className="p-3 cursor-pointer hover:bg-accent"
                onClick={() => handleEdit(test)}
                data-testid={`test-card-${test.id}`}
              >
                <div className="font-medium text-sm">{test.title}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  <Badge variant="outline" className="mr-1">{test.type}</Badge>
                  {test.testedAt && formatDate(test.testedAt)}
                </div>
              </Card>
            ))}
            {tests.length === 0 && (
              <div className="text-center text-muted-foreground text-sm py-4">
                No tests
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Tests & Validation</h1>
          <p className="text-sm text-muted-foreground">Manage test cases and validation evidence</p>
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
            variant={view === "kanban" ? "default" : "outline"}
            onClick={() => setView("kanban")}
            data-testid="view-kanban"
          >
            Kanban
          </Button>
          <Button 
            onClick={() => {
              setEditingTest(null);
              setIsFormOpen(true);
            }}
            data-testid="add-test-case"
          >
            Add Test Case
          </Button>
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        {view === "table" ? (
          <DataTable
            title=""
            data={testCases}
            columns={columns}
            onAdd={() => {
              setEditingTest(null);
              setIsFormOpen(true);
            }}
            onEdit={handleEdit}
            onDelete={handleDelete}
            isLoading={isLoading}
            addLabel="Add Test Case"
            emptyMessage="No test cases found. Create your first test case."
          />
        ) : (
          <KanbanView />
        )}

        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <TestCaseForm
            initialData={editingTest || undefined}
            onSubmit={handleSubmit}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingTest(null);
            }}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
