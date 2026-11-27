import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./utopy-css/tokens.css";
import "./utopy-css/base.css";
import "./utopy-css/components.css";
import "./utopy-css/layouts.css";
import "./styles/app.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
