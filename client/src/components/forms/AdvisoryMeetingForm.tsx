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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const advisoryMeetingFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  participants: z.string().optional(),
  agenda: z.string().optional(),
  decisions: z.string().optional(),
  actionsLinear: z.string().optional(),
  minutesFile: z.string().optional(),
});

type AdvisoryMeetingFormValues = z.infer<typeof advisoryMeetingFormSchema>;

interface AdvisoryMeetingFormProps {
  initialData?: Partial<AdvisoryMeetingFormValues>;
  onSubmit: (data: AdvisoryMeetingFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function AdvisoryMeetingForm({ initialData, onSubmit, onCancel, isSubmitting }: AdvisoryMeetingFormProps) {
  const form = useForm<AdvisoryMeetingFormValues>({
    resolver: zodResolver(advisoryMeetingFormSchema),
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      participants: "",
      agenda: "",
      decisions: "",
      actionsLinear: "",
      minutesFile: "",
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Advisory Meeting" : "Create Advisory Meeting"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Meeting Date *</FormLabel>
                  <FormControl>
                    <Input 
                      type="datetime-local"
                      {...field} 
                      data-testid="meeting-date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="participants"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Participants</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="List meeting participants..."
                      className="resize-none" 
                      rows={3}
                      {...field} 
                      data-testid="meeting-participants"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="agenda"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Agenda</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Meeting agenda and topics..."
                      className="resize-none" 
                      rows={6}
                      {...field} 
                      data-testid="meeting-agenda"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decisions"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Decisions Made</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Key decisions and outcomes..."
                      className="resize-none" 
                      rows={6}
                      {...field} 
                      data-testid="meeting-decisions"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="actionsLinear"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Actions (Linear Link)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Link to Linear actions/tickets"
                      {...field} 
                      data-testid="meeting-actions"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="minutesFile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Minutes File</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Link to meeting minutes file"
                      {...field} 
                      data-testid="meeting-minutes"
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
                {isSubmitting ? "Saving..." : "Save Meeting"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
