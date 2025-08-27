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
import { SEVERITY_LEVELS, PROBABILITY_LEVELS, calculateRiskScore, getRiskLevel } from "@/lib/riskCalculations";
import RiskBadge from "@/components/RiskBadge";

const riskFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  hazard: z.string().optional(),
  situation: z.string().optional(),
  harm: z.string().optional(),
  severity: z.enum(["S1", "S2", "S3", "S4", "S5"]),
  probability: z.enum(["P1", "P2", "P3", "P4", "P5"]),
  mitigations: z.string().optional(),
  verificationEvidence: z.string().optional(),
  residualSeverity: z.enum(["S1", "S2", "S3", "S4", "S5"]).optional(),
  residualProbability: z.enum(["P1", "P2", "P3", "P4", "P5"]).optional(),
  acceptable: z.boolean().default(false),
  status: z.enum(["Open", "Mitigated", "Verified", "Closed"]).default("Open"),
});

type RiskFormValues = z.infer<typeof riskFormSchema>;

interface RiskFormProps {
  initialData?: Partial<RiskFormValues>;
  onSubmit: (data: RiskFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function RiskForm({ initialData, onSubmit, onCancel, isSubmitting }: RiskFormProps) {
  const form = useForm<RiskFormValues>({
    resolver: zodResolver(riskFormSchema),
    defaultValues: {
      title: "",
      hazard: "",
      situation: "",
      harm: "",
      severity: "S1",
      probability: "P1",
      mitigations: "",
      verificationEvidence: "",
      residualSeverity: undefined,
      residualProbability: undefined,
      acceptable: false,
      status: "Open",
      ...initialData,
    },
  });

  const watchedValues = form.watch();
  const initialScore = calculateRiskScore(watchedValues.severity, watchedValues.probability);
  const residualScore = watchedValues.residualSeverity && watchedValues.residualProbability 
    ? calculateRiskScore(watchedValues.residualSeverity, watchedValues.residualProbability)
    : null;

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Risk Assessment" : "Create Risk Assessment"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Risk Title *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter risk title" 
                        {...field} 
                        data-testid="risk-title"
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
                        <SelectTrigger data-testid="risk-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="Mitigated">Mitigated</SelectItem>
                        <SelectItem value="Verified">Verified</SelectItem>
                        <SelectItem value="Closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Risk Analysis */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="hazard"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hazard Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the hazard..."
                        className="resize-none" 
                        {...field} 
                        data-testid="risk-hazard"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="situation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hazardous Situation</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the hazardous situation..."
                        className="resize-none" 
                        {...field} 
                        data-testid="risk-situation"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="harm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Potential Harm</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the potential harm..."
                        className="resize-none" 
                        {...field} 
                        data-testid="risk-harm"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Initial Risk Assessment */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Initial Risk Assessment</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="severity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Severity *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="risk-severity">
                            <SelectValue placeholder="Select severity" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(SEVERITY_LEVELS).map(([key, level]) => (
                            <SelectItem key={key} value={key}>
                              {key} - {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="probability"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Probability *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="risk-probability">
                            <SelectValue placeholder="Select probability" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(PROBABILITY_LEVELS).map(([key, level]) => (
                            <SelectItem key={key} value={key}>
                              {key} - {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex items-end">
                  <div className="space-y-2">
                    <FormLabel>Initial Score</FormLabel>
                    <div className="flex items-center space-x-2">
                      <RiskBadge 
                        severity={watchedValues.severity}
                        probability={watchedValues.probability}
                        score={initialScore}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mitigation Measures */}
            <FormField
              control={form.control}
              name="mitigations"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mitigation Measures</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe mitigation measures..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="risk-mitigations"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="verificationEvidence"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Verification Evidence</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Link to evidence files or documents"
                      {...field} 
                      data-testid="risk-evidence"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Residual Risk Assessment */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Residual Risk Assessment</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="residualSeverity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Residual Severity</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="risk-residual-severity">
                            <SelectValue placeholder="Select severity" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(SEVERITY_LEVELS).map(([key, level]) => (
                            <SelectItem key={key} value={key}>
                              {key} - {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="residualProbability"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Residual Probability</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="risk-residual-probability">
                            <SelectValue placeholder="Select probability" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(PROBABILITY_LEVELS).map(([key, level]) => (
                            <SelectItem key={key} value={key}>
                              {key} - {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {residualScore && (
                  <div className="flex items-end">
                    <div className="space-y-2">
                      <FormLabel>Residual Score</FormLabel>
                      <div className="flex items-center space-x-2">
                        <RiskBadge 
                          severity={watchedValues.residualSeverity!}
                          probability={watchedValues.residualProbability!}
                          score={residualScore}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Risk Acceptability */}
            <FormField
              control={form.control}
              name="acceptable"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="risk-acceptable"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Risk is acceptable</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            {/* Form Actions */}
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
                {isSubmitting ? "Saving..." : "Save Risk Assessment"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
