import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { SessionProvider } from "./session";
import { ConfirmProvider } from "./components/confirm";
import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/app.css";
import "./styles/motion.css";
import { MotionRoot } from "./motion";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionRoot>
      <BrowserRouter>
        <SessionProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </SessionProvider>
      </BrowserRouter>
    </MotionRoot>
  </StrictMode>,
);
