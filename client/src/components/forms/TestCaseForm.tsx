import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const testCaseFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.enum(["Functional", "Usability", "Safety", "Regression"]),
  steps: z.string().optional(),
  expected: z.string().optional(),
  result: z.enum(["Pass", "Fail", "N/A"]).optional(),
  evidence: z.string().optional(),
  relatedRequirement: z.string().optional(),
});

type TestCaseFormValues = z.infer<typeof testCaseFormSchema>;

interface TestCaseFormProps {
  initialData?: Partial<TestCaseFormValues>;
  onSubmit: (data: TestCaseFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function TestCaseForm({ initialData, onSubmit, onCancel, isSubmitting }: TestCaseFormProps) {
  const form = useForm<TestCaseFormValues>({
    resolver: zodResolver(testCaseFormSchema),
    defaultValues: {
      title: "",
      type: "Functional",
      steps: "",
      expected: "",
      result: undefined,
      evidence: "",
      relatedRequirement: "",
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Test Case" : "Create Test Case"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Test Case Title *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter test case title" 
                        {...field} 
                        data-testid="test-title"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Test Type *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="test-type">
                          <SelectValue placeholder="Select test type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Functional">Functional</SelectItem>
                        <SelectItem value="Usability">Usability</SelectItem>
                        <SelectItem value="Safety">Safety</SelectItem>
                        <SelectItem value="Regression">Regression</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="result"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Test Result</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger data-testid="test-result">
                          <SelectValue placeholder="Select result" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Pass">Pass</SelectItem>
                        <SelectItem value="Fail">Fail</SelectItem>
                        <SelectItem value="N/A">N/A</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="relatedRequirement"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Related Requirement</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Enter related requirement reference"
                      {...field} 
                      data-testid="test-requirement"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="steps"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Test Steps</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="1. Step one&#10;2. Step two&#10;3. Step three"
                      className="resize-none" 
                      rows={6}
                      {...field} 
                      data-testid="test-steps"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="expected"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Expected Results</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the expected results..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="test-expected"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="evidence"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Evidence/Attachments</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Link to test evidence files"
                      {...field} 
                      data-testid="test-evidence"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-3 pt-4 border-t border-border">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onCancel}
                data-testid="cancel-button"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={isSubmitting}
                data-testid="submit-button"
              >
                {isSubmitting ? "Saving..." : "Save Test Case"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
