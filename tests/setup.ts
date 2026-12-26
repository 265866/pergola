import { afterEach } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

// The browser tests drive a real browser, and need Bun's own network globals to do it.
if (!process.env.PERGOLA_BROWSER) {
  GlobalRegistrator.register({ url: "http://localhost/", width: 1280, height: 800 });
  const { cleanup } = await import("@testing-library/react");
  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.removeAttribute("data-pg-mode");
  });
}
