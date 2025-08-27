import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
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

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <Layout>
          <Route path="/" component={Dashboard} />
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
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
