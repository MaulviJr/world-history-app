import React from "react";
import ReactDOM from "react-dom/client";
import IslamicHistoryDashboard from "./components/IslamicHistoryDashboard";
import "./styles.css";
import "./utils/supabase";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: false } },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <IslamicHistoryDashboard />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
