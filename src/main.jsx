import React from "react";
import ReactDOM from "react-dom/client";
import COPESurveyRecorder from "./COPESurveyRecorder.jsx";

// 全域基本樣式：滿版、深色底、避免 iOS 橡皮筋回彈露白
const globalStyle = document.createElement("style");
globalStyle.textContent = `
  * { -webkit-tap-highlight-color: transparent; }
  html, body { margin: 0; padding: 0; background: #0B1420; overscroll-behavior: none; }
  #root { min-height: 100vh; min-height: 100dvh; }
  input, textarea, select, button { font-family: inherit; }
`;
document.head.appendChild(globalStyle);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <COPESurveyRecorder />
  </React.StrictMode>
);
