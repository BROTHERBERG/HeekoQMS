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

const settingsFormSchema = z.object({
  companyName: z.string().optional(),
  companyAddress: z.string().optional(),
  ceSignerName: z.string().optional(),
  ceSignerTitle: z.string().optional(),
  logoUrl: z.string().optional(),
  emergencyNumbers: z.string().optional(),
  slackWebhook: z.string().optional(),
  emailWebhook: z.string().optional(),
});

type SettingsFormValues = z.infer<typeof settingsFormSchema>;

interface SettingsFormProps {
  initialData?: Partial<SettingsFormValues>;
  onSubmit: (data: SettingsFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function SettingsForm({ initialData, onSubmit, onCancel, isSubmitting }: SettingsFormProps) {
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      companyName: "",
      companyAddress: "",
      ceSignerName: "",
      ceSignerTitle: "",
      logoUrl: "",
      emergencyNumbers: "15/112",
      slackWebhook: "",
      emailWebhook: "",
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Company Settings</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Company Information</h3>
              
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Your company name" 
                        {...field} 
                        data-testid="company-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="companyAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Address</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Company address..."
                        className="resize-none" 
                        rows={3}
                        {...field} 
                        data-testid="company-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="logoUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Logo URL</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="https://example.com/logo.png"
                        {...field} 
                        data-testid="logo-url"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">CE Declaration Signatory</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ceSignerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Signer Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Full name"
                          {...field} 
                          data-testid="ce-signer-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ceSignerTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Signer Title</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., CEO, CTO"
                          {...field} 
                          data-testid="ce-signer-title"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Emergency & Notifications</h3>
              
              <FormField
                control={form.control}
                name="emergencyNumbers"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Emergency Numbers</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="15/112"
                        {...field} 
                        data-testid="emergency-numbers"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slackWebhook"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slack Webhook URL</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="https://hooks.slack.com/..."
                        {...field} 
                        data-testid="slack-webhook"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="emailWebhook"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Webhook URL</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="https://api.example.com/email"
                        {...field} 
                        data-testid="email-webhook"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                {isSubmitting ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
