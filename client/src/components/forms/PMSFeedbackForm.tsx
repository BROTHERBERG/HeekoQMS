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
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const pmsFeedbackFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  source: z.enum(["Beta user", "App review", "Support", "Advisory Board"]),
  feedback: z.string().min(1, "Feedback is required"),
  action: z.string().optional(),
  done: z.boolean().default(false),
});

type PMSFeedbackFormValues = z.infer<typeof pmsFeedbackFormSchema>;

interface PMSFeedbackFormProps {
  initialData?: Partial<PMSFeedbackFormValues>;
  onSubmit: (data: PMSFeedbackFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function PMSFeedbackForm({ initialData, onSubmit, onCancel, isSubmitting }: PMSFeedbackFormProps) {
  const form = useForm<PMSFeedbackFormValues>({
    resolver: zodResolver(pmsFeedbackFormSchema),
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      source: "Beta user",
      feedback: "",
      action: "",
      done: false,
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit PMS Feedback" : "Create PMS Feedback"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date *</FormLabel>
                    <FormControl>
                      <Input 
                        type="date"
                        {...field} 
                        data-testid="pms-date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="pms-source">
                          <SelectValue placeholder="Select source" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Beta user">Beta user</SelectItem>
                        <SelectItem value="App review">App review</SelectItem>
                        <SelectItem value="Support">Support</SelectItem>
                        <SelectItem value="Advisory Board">Advisory Board</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="feedback"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Feedback *</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Enter the feedback received..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="pms-feedback"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="action"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Action Taken</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the action taken or planned..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="pms-action"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="done"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="pms-done"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Action completed</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Mark as done when action has been completed
                    </p>
                  </div>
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
                {isSubmitting ? "Saving..." : "Save PMS Feedback"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
