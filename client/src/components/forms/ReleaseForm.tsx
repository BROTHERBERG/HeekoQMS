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

const releaseFormSchema = z.object({
  version: z.string().min(1, "Version is required"),
  date: z.string().min(1, "Date is required"),
  type: z.enum(["Major", "Minor", "Patch"]),
  changelog: z.string().optional(),
  status: z.enum(["Build", "QA", "Approved", "Live"]).default("Build"),
  artifacts: z.string().optional(),
  notes: z.string().optional(),
});

type ReleaseFormValues = z.infer<typeof releaseFormSchema>;

interface ReleaseFormProps {
  initialData?: Partial<ReleaseFormValues>;
  onSubmit: (data: ReleaseFormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function ReleaseForm({ initialData, onSubmit, onCancel, isSubmitting }: ReleaseFormProps) {
  const form = useForm<ReleaseFormValues>({
    resolver: zodResolver(releaseFormSchema),
    defaultValues: {
      version: "",
      date: new Date().toISOString().split('T')[0],
      type: "Minor",
      changelog: "",
      status: "Build",
      artifacts: "",
      notes: "",
      ...initialData,
    },
  });

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{initialData ? "Edit Release" : "Create Release"}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="version"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Version *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., v1.0.0" 
                        {...field} 
                        data-testid="release-version"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Release Date *</FormLabel>
                    <FormControl>
                      <Input 
                        type="date"
                        {...field} 
                        data-testid="release-date"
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
                    <FormLabel>Release Type *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="release-type">
                          <SelectValue placeholder="Select release type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Major">Major</SelectItem>
                        <SelectItem value="Minor">Minor</SelectItem>
                        <SelectItem value="Patch">Patch</SelectItem>
                      </SelectContent>
                    </Select>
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
                        <SelectTrigger data-testid="release-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Build">Build</SelectItem>
                        <SelectItem value="QA">QA</SelectItem>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Live">Live</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="changelog"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Changelog</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="- Feature 1&#10;- Bug fix 2&#10;- Improvement 3"
                      className="resize-none" 
                      rows={6}
                      {...field} 
                      data-testid="release-changelog"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="artifacts"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Artifacts</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Links to build artifacts, repo tags, etc."
                      {...field} 
                      data-testid="release-artifacts"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Additional notes about this release..."
                      className="resize-none" 
                      rows={4}
                      {...field} 
                      data-testid="release-notes"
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
                {isSubmitting ? "Saving..." : "Save Release"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
