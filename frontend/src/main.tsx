import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";

import App from "@/App";
import "@/index.css";
import "@/styles/landing.css";
import { initGlobalButtonRipple } from "@/utils/globalButtonRipple";
import { initGlobalSpotlightGlow } from "@/utils/globalSpotlightGlow";

initGlobalButtonRipple();
initGlobalSpotlightGlow();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Analytics />
  </StrictMode>
);
