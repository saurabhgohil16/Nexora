import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";

import { CurtainPreloader } from "@/components/ui/CurtainPreloader";
import { AppProvider } from "@/context/AppContext";
import { AuthProvider } from "@/context/AuthContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { AppRoutes } from "@/routes/AppRoutes";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 10000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <OnboardingProvider>
              <BrowserRouter>
                <CurtainPreloader />
                <AppRoutes />
              </BrowserRouter>
            </OnboardingProvider>
          </WorkspaceProvider>
        </AuthProvider>
      </AppProvider>
    </QueryClientProvider>
  );
}

export default App;
