import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      // Banners, snow and category filters are decided after mount on purpose:
      // pages are prerendered, so "today" is only known in the browser.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
];

export default config;
