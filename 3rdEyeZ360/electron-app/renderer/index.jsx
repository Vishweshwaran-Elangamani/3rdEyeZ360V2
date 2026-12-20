import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/base/global.css";
import "./styles/base/AppRoot.css";
import AppTitleBar from "./components/layout/AppTitleBar";
import { AppErrorBoundary } from "./app/AppErrorBoundary";
import App from "./app/AppRouter";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppTitleBar />
    <main className="app-viewport">
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </main>
  </React.StrictMode>,
);
