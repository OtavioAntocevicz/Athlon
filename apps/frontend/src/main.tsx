import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { registerPwa } from "./lib/register-pwa";
import { hideBootSplash } from "./lib/hide-boot-splash";
import { iniciarSentry } from "./lib/sentry";
import "./styles/globals.css";

iniciarSentry();
registerPwa();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

hideBootSplash();
