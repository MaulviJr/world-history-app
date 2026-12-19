import React from "react";
import ReactDOM from "react-dom/client";
import IslamicHistoryDashboard from "./components/IslamicHistoryDashboard";
import "./styles.css";
import "./utils/supabase";


ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <IslamicHistoryDashboard />
  </React.StrictMode>,
);
