
  import { createRoot } from "react-dom/client";
  import App from "./App.tsx";
  import { AuthProvider } from "./lib/auth";
  import { Toaster } from "./components/ui/sonner";
  import "./index.css";

  createRoot(document.getElementById("root")!).render(
    <AuthProvider>
      <App />
      <Toaster richColors position="bottom-right" />
    </AuthProvider>
  );
