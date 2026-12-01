import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./theme/themes.css";
import "./theme/dashboard.css";
import "./theme/responsive.css";
import "./theme/gameplay.css";
import "./theme/uno.css";
import "./theme/poker.css";
import "./theme/wordle.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
