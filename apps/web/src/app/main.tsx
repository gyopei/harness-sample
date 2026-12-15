import "@fontsource/source-sans-pro/300.css";
import "@fontsource/source-sans-pro/400.css";
import "@fontsource/source-sans-pro/600.css";
import "@fontsource/source-sans-pro/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/700.css";
import "ionicons/css/ionicons.min.css";
import "./styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider, startAuth } from "../auth/auth.tsx";
import { createRouter, errorPath } from "./router.tsx";

// 読み込みに失敗したら、読み直さずにすぐエラーを出す。4xx は読み直しても変わらず、5xx と通信エラーでも読み直す間は何も出ないため
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const router = createRouter(queryClient);
const startup = window.location.pathname === errorPath ? null : startAuth();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider startup={startup}>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
