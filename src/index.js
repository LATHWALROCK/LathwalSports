import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="bottom-right"
        containerStyle={{ zIndex: 999 }}
        toastOptions={{
          style: {
            background: "#1a1a24",
            color: "#e2e2e8",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            borderRadius: "10px",
            fontSize: "13px",
            boxShadow: "0 10px 32px rgba(0, 0, 0, 0.5)",
          },
          success: {
            iconTheme: { primary: "#22c55e", secondary: "#1a1a24" },
          },
          error: {
            iconTheme: { primary: "#ef4444", secondary: "#1a1a24" },
          },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
