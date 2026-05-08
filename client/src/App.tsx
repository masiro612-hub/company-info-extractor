import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Locations from "./pages/Locations";
import LocationDetail from "./pages/LocationDetail";
import Posts from "./pages/Posts";
import Reviews from "./pages/Reviews";
import Insights from "./pages/Insights";
import Photos from "./pages/Photos";
import Questions from "./pages/Questions";
import LocationSettings from "./pages/LocationSettings";
import Settings from "./pages/Settings";

function Router() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/locations" component={Locations} />
        <Route path="/locations/:id" component={LocationDetail} />
        <Route path="/locations/:id/posts" component={Posts} />
        <Route path="/locations/:id/reviews" component={Reviews} />
        <Route path="/locations/:id/insights" component={Insights} />
        <Route path="/locations/:id/photos" component={Photos} />
        <Route path="/locations/:id/questions" component={Questions} />
        <Route path="/locations/:id/settings" component={LocationSettings} />
        <Route path="/settings" component={Settings} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
