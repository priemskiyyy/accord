import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/web/App";
import "@/app/registered";
import "@/web/main.css";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("There is no #root in index.html.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
