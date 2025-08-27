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

const gdprRegisterFormSchema = z.object({
  processingName: z.string().min(1, "Processing name is required"),
  purpose: z.string().optional(),
  legalBasis: z.enum(["Explicit consent"]),
  dataCategories: z.array(z.string()).optional(),
  recipients: z.string().optional(),
  transferOutsideEU: z.boolean().default(false),
  retention: z.string().optional(),
  securityMeasures: z.array(z.string()).optional(),
  dpiaLink: z.string().optional(),
});

type GDPRRegisterFormValues = z.infer<typeof gdprRegisterFormSchema>;

interface GDPRRegisterFormProps {
  initialData?: Partial<GDPRRegisterFormValues>;
  onSubmit: (data: GDPRRegisterFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function GDPRRegisterForm({ initialData, onSubmit, onCancel, isSubmitting }: GDPRRegisterFormProps) {
  const form = useForm<GDPRRegisterFormValues>({
    resolver: zodResolver(gdprRegisterFormSchema),
    defaultValues: {
      processingName: "",
      purpose: "",
      legalBasis: "Explicit consent",
      dataCategories: [],
      recipients: "",
      transferOutsideEU: false,
      retention: "",
      securityMeasures: [],
      dpiaLink: "",
      ...initialData,
    },
  });

  const dataCategories = ["Health", "Profile", "Usage", "None"];
  const securityMeasures = ["Pseudonymization", "Local encryption", "Minimization", "Access control"];

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit GDPR Register Entry" : "Create GDPR Register Entry"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="processingName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Processing Name *</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., Chat LLM request" 
                      {...field} 
                      data-testid="gdpr-processing-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="purpose"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Purpose</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the purpose of processing..."
                      className="resize-none" 
                      rows={3}
                      {...field} 
                      data-testid="gdpr-purpose"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="legalBasis"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Legal Basis *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="gdpr-legal-basis">
                        <SelectValue placeholder="Select legal basis" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Explicit consent">Explicit consent</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dataCategories"
              render={() => (
                <FormItem>
                  <div className="mb-4">
                    <FormLabel>Data Categories</FormLabel>
                  </div>
                  {dataCategories.map((category) => (
                    <FormField
                      key={category}
                      control={form.control}
                      name="dataCategories"
                      render={({ field }) => {
                        return (
                          <FormItem
                            key={category}
                            className="flex flex-row items-start space-x-3 space-y-0"
                          >
                            <FormControl>
                              <Checkbox
                                checked={field.value?.includes(category)}
                                onCheckedChange={(checked) => {
                                  return checked
                                    ? field.onChange([...field.value || [], category])
                                    : field.onChange(
                                        field.value?.filter(
                                          (value) => value !== category
                                        )
                                      )
                                }}
                                data-testid={`gdpr-data-category-${category.toLowerCase()}`}
                              />
                            </FormControl>
                            <FormLabel className="font-normal">
                              {category}
                            </FormLabel>
                          </FormItem>
                        )
                      }}
                    />
                  ))}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="recipients"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Recipients</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., LLM provider (pseudonymized)"
                      {...field} 
                      data-testid="gdpr-recipients"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="transferOutsideEU"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="gdpr-transfer-outside-eu"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Transfer outside EU</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Check if data is transferred outside the European Union
                    </p>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="retention"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Retention Period</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., 12 months"
                      {...field} 
                      data-testid="gdpr-retention"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="securityMeasures"
              render={() => (
                <FormItem>
                  <div className="mb-4">
                    <FormLabel>Security Measures</FormLabel>
                  </div>
                  {securityMeasures.map((measure) => (
                    <FormField
                      key={measure}
                      control={form.control}
                      name="securityMeasures"
                      render={({ field }) => {
                        return (
                          <FormItem
                            key={measure}
                            className="flex flex-row items-start space-x-3 space-y-0"
                          >
                            <FormControl>
                              <Checkbox
                                checked={field.value?.includes(measure)}
                                onCheckedChange={(checked) => {
                                  return checked
                                    ? field.onChange([...field.value || [], measure])
                                    : field.onChange(
                                        field.value?.filter(
                                          (value) => value !== measure
                                        )
                                      )
                                }}
                                data-testid={`gdpr-security-measure-${measure.toLowerCase().replace(/\s+/g, '-')}`}
                              />
                            </FormControl>
                            <FormLabel className="font-normal">
                              {measure}
                            </FormLabel>
                          </FormItem>
                        )
                      }}
                    />
                  ))}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dpiaLink"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>DPIA Link</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Link to Data Protection Impact Assessment"
                      {...field} 
                      data-testid="gdpr-dpia-link"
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
                {isSubmitting ? "Saving..." : "Save GDPR Entry"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
