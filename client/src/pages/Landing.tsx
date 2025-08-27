import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, CheckCircle, FileText, Users } from "lucide-react";

export default function Landing() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-primary rounded-xl flex items-center justify-center">
              <Shield className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-foreground">Heeko CE QMS</h1>
          <p className="text-xl text-muted-foreground">Class I Medical Device Quality Management System</p>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Streamlined ISO 13485 and MDR compliance for lean startups. 
            Manage risks, validation, releases, and documentation with minimal friction.
          </p>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CheckCircle className="h-8 w-8 text-green-600 mb-2" />
              <CardTitle>Risk Management</CardTitle>
              <CardDescription>
                Automated risk scoring, traffic-light visualization, and comprehensive mitigation tracking.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <FileText className="h-8 w-8 text-blue-600 mb-2" />
              <CardTitle>Documentation</CardTitle>
              <CardDescription>
                Technical file generation, disclaimer management, and one-click PDF exports.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Users className="h-8 w-8 text-purple-600 mb-2" />
              <CardTitle>Role-Based Access</CardTitle>
              <CardDescription>
                Granular permissions for Admin, CXO, Tech, Clinician, and Viewer roles.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Login Card */}
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle>Welcome Back</CardTitle>
            <CardDescription>
              Sign in to access your quality management dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleLogin} 
              className="w-full" 
              size="lg"
              data-testid="login-button"
            >
              Sign In
            </Button>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-sm text-muted-foreground">
          <p>Class I self-certification • Privacy by design • Minimal compliance overhead</p>
        </div>
      </div>
    </div>
  );
}
