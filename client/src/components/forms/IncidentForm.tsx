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

const incidentFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.enum(["Critical bug", "User complaint", "Safety/Content", "Security"]),
  severity: z.enum(["Minor", "Major", "Critical"]),
  description: z.string().optional(),
  detectedAt: z.string().min(1, "Detection date is required"),
  rootCause: z.string().optional(),
  correctiveAction: z.string().optional(),
  preventiveAction: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.enum(["Open", "In progress", "Verified", "Closed"]).default("Open"),
  evidence: z.string().optional(),
});

type IncidentFormValues = z.infer<typeof incidentFormSchema>;

interface IncidentFormProps {
  initialData?: Partial<IncidentFormValues>;
  onSubmit: (data: IncidentFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function IncidentForm({ initialData, onSubmit, onCancel, isSubmitting }: IncidentFormProps) {
  const form = useForm<IncidentFormValues>({
    resolver: zodResolver(incidentFormSchema),
    defaultValues: {
      title: "",
      type: "Critical bug",
      severity: "Minor",
      description: "",
      detectedAt: new Date().toISOString().split('T')[0],
      rootCause: "",
      correctiveAction: "",
      preventiveAction: "",
      dueDate: "",
      status: "Open",
      evidence: "",
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Incident/CAPA" : "Create Incident/CAPA"}</CardTitle>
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
                    <FormLabel>Incident Title *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter incident title" 
                        {...field} 
                        data-testid="incident-title"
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
                    <FormLabel>Incident Type *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="incident-type">
                          <SelectValue placeholder="Select incident type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Critical bug">Critical bug</SelectItem>
                        <SelectItem value="User complaint">User complaint</SelectItem>
                        <SelectItem value="Safety/Content">Safety/Content</SelectItem>
                        <SelectItem value="Security">Security</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="severity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Severity *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="incident-severity">
                          <SelectValue placeholder="Select severity" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Minor">Minor</SelectItem>
                        <SelectItem value="Major">Major</SelectItem>
                        <SelectItem value="Critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="detectedAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Detected Date *</FormLabel>
                    <FormControl>
                      <Input 
                        type="date"
                        {...field} 
                        data-testid="incident-detected-date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date</FormLabel>
                    <FormControl>
                      <Input 
                        type="date"
                        {...field} 
                        data-testid="incident-due-date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="incident-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="In progress">In progress</SelectItem>
                        <SelectItem value="Verified">Verified</SelectItem>
                        <SelectItem value="Closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the incident..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="incident-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rootCause"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Root Cause Analysis</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Analyze the root cause..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="incident-root-cause"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="correctiveAction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Corrective Action</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe corrective actions taken..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="incident-corrective-action"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="preventiveAction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Preventive Action</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe preventive actions to avoid recurrence..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="incident-preventive-action"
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
                      placeholder="Link to evidence files"
                      {...field} 
                      data-testid="incident-evidence"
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
                {isSubmitting ? "Saving..." : "Save Incident/CAPA"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
