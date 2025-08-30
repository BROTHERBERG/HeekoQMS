import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import ErrorBoundary from "@/components/ErrorBoundary";
import { PageLoadingSpinner } from "@/components/LoadingSpinner";
import { setupGlobalErrorHandling } from "@/hooks/useErrorHandler";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import RiskRegister from "@/pages/RiskRegister";
import TestsValidation from "@/pages/TestsValidation";
import Releases from "@/pages/Releases";
import IncidentsCAPA from "@/pages/IncidentsCAPA";
import DisclaimersIFU from "@/pages/DisclaimersIFU";
import PMSFeedback from "@/pages/PMSFeedback";
import GDPRRegister from "@/pages/GDPRRegister";
import AdvisoryBoard from "@/pages/AdvisoryBoard";
import Settings from "@/pages/Settings";
import Layout from "@/components/Layout";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <PageLoadingSpinner />;
  }

  return (
    <Switch>
      {!isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <Layout>
          <Route path="/" component={Dashboard} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/risks" component={RiskRegister} />
          <Route path="/tests" component={TestsValidation} />
          <Route path="/releases" component={Releases} />
          <Route path="/incidents" component={IncidentsCAPA} />
          <Route path="/disclaimers" component={DisclaimersIFU} />
          <Route path="/pms" component={PMSFeedback} />
          <Route path="/gdpr" component={GDPRRegister} />
          <Route path="/advisory" component={AdvisoryBoard} />
          <Route path="/settings" component={Settings} />
        </Layout>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    const cleanup = setupGlobalErrorHandling();
    return cleanup;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}

export default App;
