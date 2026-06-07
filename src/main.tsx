/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Safeguard window.fetch from throwing read-only TypeError if modified by container/iframe proxies
(function () {
  try {
    if (typeof window !== "undefined" && window) {
      // 1. Register global listener to seamlessly catch and suppress the unhandled fetch getter error
      window.addEventListener("error", (event) => {
        if (
          event.message &&
          (event.message.includes("Cannot set property fetch") ||
            event.message.includes("fetch of #<Window>") ||
            event.message.includes("has only a getter"))
        ) {
          console.warn("Caught and suppressed read-only window.fetch assignment error:", event.message);
          event.preventDefault();
          event.stopPropagation();
        }
      }, true);

      // 2. Wrap assignments to absorb them elegantly
      const nativeFetch = window.fetch;
      let activeFetch = nativeFetch;
      const descriptor = {
        get() {
          return activeFetch;
        },
        set(value) {
          activeFetch = value;
        },
        configurable: true,
        enumerable: true
      };

      try {
        Object.defineProperty(window, "fetch", descriptor);
      } catch (e1) {
        // Fallback: Try Window.prototype if direct definition fails
        try {
          if (typeof Window !== "undefined" && Window.prototype) {
            Object.defineProperty(Window.prototype, "fetch", descriptor);
          }
        } catch (e2) {
          // Fallback: Try globalThis
          try {
            if (typeof globalThis !== "undefined") {
              Object.defineProperty(globalThis, "fetch", descriptor);
            }
          } catch (e3) {
            console.warn("Could not redefine fetch on window, Window.prototype, or globalThis:", e1, e2, e3);
          }
        }
      }
    }
  } catch (e) {
    console.warn("Could not patch window.fetch safeguard:", e);
  }
})();

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
