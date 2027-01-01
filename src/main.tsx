import React from "react";
import ReactDOM from "react-dom/client";
import IslamicHistoryDashboard from "./components/IslamicHistoryDashboard";
import "./styles.css";
import "./utils/supabase";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Suspense, lazy } from "react";

const AdminRoutes = lazy(() => import("./components/admin/AdminRoutes"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: false } },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<IslamicHistoryDashboard />} />
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<div className="admin-loading">Loading admin…</div>}>
                <AdminRoutes />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
