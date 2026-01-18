import p5 from "p5";
import { createRoot } from "react-dom/client";
import { App } from "./App";

// Disable p5 Friendly Error System (it can choke on bundled/minified code and spam errors)
p5.disableFriendlyErrors = true;

const container = document.getElementById("app");
const root = createRoot(container);
root.render(<App />);


