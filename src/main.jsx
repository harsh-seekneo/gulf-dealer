import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, createRoutesFromElements, RouterProvider } from "react-router-dom";
import "./index.css";
import App from "./app/App";
import appRoutes from "./app/AppRoutes";

const router = createBrowserRouter([
  { element: <App />, children: createRoutesFromElements(appRoutes) },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
