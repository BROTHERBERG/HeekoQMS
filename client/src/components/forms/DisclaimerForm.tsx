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

const disclaimerFormSchema = z.object({
  type: z.enum(["Onboarding", "InAppBanner", "ExportPDF", "Website"]),
  text: z.string().min(1, "Text is required"),
  version: z.string().min(1, "Version is required"),
  active: z.boolean().default(true),
});

type DisclaimerFormValues = z.infer<typeof disclaimerFormSchema>;

interface DisclaimerFormProps {
  initialData?: Partial<DisclaimerFormValues>;
  onSubmit: (data: DisclaimerFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function DisclaimerForm({ initialData, onSubmit, onCancel, isSubmitting }: DisclaimerFormProps) {
  const form = useForm<DisclaimerFormValues>({
    resolver: zodResolver(disclaimerFormSchema),
    defaultValues: {
      type: "Onboarding",
      text: "",
      version: "v1.0",
      active: true,
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Disclaimer/IFU" : "Create Disclaimer/IFU"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Disclaimer Type *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="disclaimer-type">
                          <SelectValue placeholder="Select disclaimer type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Onboarding">Onboarding</SelectItem>
                        <SelectItem value="InAppBanner">In-App Banner</SelectItem>
                        <SelectItem value="ExportPDF">Export PDF</SelectItem>
                        <SelectItem value="Website">Website</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="version"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Version *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., v1.0" 
                        {...field} 
                        data-testid="disclaimer-version"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="text"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Disclaimer Text *</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Enter the disclaimer text..."
                      className="resize-none" 
                      rows={8}
                      {...field} 
                      data-testid="disclaimer-text"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="disclaimer-active"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Active</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Active disclaimers will be shown in the application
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
                {isSubmitting ? "Saving..." : "Save Disclaimer"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
