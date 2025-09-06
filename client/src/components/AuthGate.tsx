import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PagePageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { signInWithEmail } from "@/lib/supabase";

interface AuthGateProps {
  children: React.ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const { user, isLoading, isAuthenticated, isSupabaseEnabled } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState("");

  // Show loading spinner while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <PageLoadingSpinner />
      </div>
    );
  }

  // Show main app if authenticated
  if (isAuthenticated) {
    return <>{children}</>;
  }

  // Handle Supabase sign in
  const handleSupabaseSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSigningIn(true);
    setError("");

    try {
      await signInWithEmail(email, password);
      // Auth state change will be handled by useAuth hook
    } catch (err: any) {
      setError(err.message || "Sign in failed");
    } finally {
      setIsSigningIn(false);
    }
  };

  // Demo mode - simple entry
  const handleDemoAccess = () => {
    // In demo mode, just refresh to trigger the mock auth
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <img src="/heeko-logo-green.svg" alt="Heeko" className="h-12" />
          </div>
          <CardTitle className="text-2xl font-bold text-center">
            Heeko QMS
          </CardTitle>
          <p className="text-sm text-muted-foreground text-center">
            Quality Management System for Medical Device Compliance
          </p>
        </CardHeader>

        <CardContent>
          {isSupabaseEnabled ? (
            // Supabase authentication form
            <form onSubmit={handleSupabaseSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your Heeko email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}

              <Button 
                type="submit" 
                className="w-full" 
                disabled={isSigningIn}
              >
                {isSigningIn ? "Signing in..." : "Sign in with Heeko"}
              </Button>

              <p className="text-xs text-muted-foreground text-center">
                Use your existing Heeko account credentials
              </p>
            </form>
          ) : (
            // Demo mode
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h3 className="text-sm font-medium text-blue-900 mb-2">
                  Demo Mode
                </h3>
                <p className="text-sm text-blue-700">
                  QMS is running in demonstration mode with sample data. 
                  Configure Supabase credentials to use real Heeko authentication.
                </p>
              </div>

              <Button 
                onClick={handleDemoAccess}
                className="w-full" 
                variant="outline"
              >
                Access QMS Demo
              </Button>

              <div className="text-xs text-muted-foreground space-y-1">
                <p><strong>Demo Features:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li>4 Heeko-specific medical device risks</li>
                  <li>Real ISO 13485 compliance workflows</li>
                  <li>Complete technical file generation</li>
                  <li>KPI dashboard with live calculations</li>
                </ul>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}