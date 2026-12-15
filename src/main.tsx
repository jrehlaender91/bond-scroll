import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// /new is saved to the home screen as its own "Add moment" icon, so it needs its own manifest
// (iPhone ignores manifest shortcuts and opens an icon at its manifest's start_url).
if (window.location.pathname === "/new") {
  document.querySelector('link[rel="manifest"]')?.setAttribute("href", "/manifest-new.webmanifest");
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", "Add moment");
  document.title = "Add moment — Year of Us";
}

createRoot(document.getElementById("root")!).render(<App />);
