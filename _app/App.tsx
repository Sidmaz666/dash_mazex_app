import { P5Canvas } from "@p5-wrapper/react";
import React, { Suspense } from "react";
import sketch from "./MazeEscapeSketch";

export function App() {
  return (
    <Suspense fallback={<div style={{ color: "white" }}>Loading…</div>}>
      <P5Canvas sketch={sketch} />
    </Suspense>
  );
}