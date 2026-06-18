import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
} from "react-router"

import type { Route } from "./+types/root"
import "./app.css"

export function links() {
  return [
    { rel: "icon", type: "image/png", href: "/icons/favicon.png" },
    { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    {
      rel: "apple-touch-icon",
      media: "(prefers-color-scheme: light)",
      href: "/icons/apple-touch-icon-light.png",
    },
    {
      rel: "apple-touch-icon",
      media: "(prefers-color-scheme: dark)",
      href: "/icons/apple-touch-icon-dark.png",
    },
  ]
}

export function meta() {
  return [
    { name: "theme-color", content: "#0092B8" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-status-bar-style", content: "black" },
    { name: "description", content: "Stratum — 3D Flipbook Viewer with AI-powered document interrogation, page turning, and mockup rendering." },
  ]
}

export function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
          (function() {
            var IGNORED_MESSAGES = [
              "Hey developer",
              "Skipping URL correction",
              "incorrect position in the NameTree",
              "willReadFrequently",
              "Download the React DevTools"
            ];
            function patchConsole(method) {
              var original = console[method];
              if (!original) return;
              console[method] = function() {
                var args = Array.prototype.slice.call(arguments);
                var msg = args.map(function(arg) {
                  try {
                    return typeof arg === "string" ? arg : JSON.stringify(arg);
                  } catch (e) {
                    return String(arg);
                  }
                }).join(" ");
                if (IGNORED_MESSAGES.some(function(pattern) { return msg.indexOf(pattern) > -1; })) {
                  return;
                }
                original.apply(console, arguments);
              };
            }
            patchConsole("log");
            patchConsole("warn");
            patchConsole("error");
            patchConsole("info");
            patchConsole("debug");

            var originalGetContext = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type, attribs) {
              if (type === "2d") {
                attribs = attribs || {};
                attribs.willReadFrequently = true;
              }
              return originalGetContext.call(this, type, attribs);
            };
          })();
        `,
          }}
        />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var MIN_WIDTH = 768;
                var blockEl = null;
                var cachedIsDark = null;
                function getIsDark() {
                  if (cachedIsDark !== null) return cachedIsDark;
                  var stored;
                  try { stored = localStorage.getItem("theme") } catch(e) {}
                  cachedIsDark = stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches);
                  return cachedIsDark;
                }
                var colors = {};
                function updateColors() {
                  var isDark = getIsDark();
                  colors = {
                    bg: isDark ? "#090B0C" : "#ffffff",
                    fg: isDark ? "#f5f5f5" : "#1a1c1e",
                    muted: isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)",
                    border: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)",
                  };
                }
                function checkScreen() {
                  updateColors();
                  if (window.innerWidth >= MIN_WIDTH) {
                    if (blockEl) {
                      blockEl.remove();
                      blockEl = null;
                      document.documentElement.style.overflow = "";
                    }
                    return;
                  }
                  if (blockEl) {
                    blockEl.style.background = colors.bg;
                    return;
                  }
                  blockEl = document.createElement("div");
                  blockEl.id = "stratum-block-overlay";
                  var isDark = getIsDark();
                  blockEl.innerHTML = \`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.5rem;height:100vh;padding:2rem;text-align:center;box-sizing:border-box"><img src="/icons/wordmark-\${isDark ? "dark" : "light"}.svg" alt="" style="width:auto;height:52px;display:block;opacity:0.9"/><div style="display:flex;flex-direction:column;gap:0.5rem;max-width:20rem"><p style="margin:0;font-family:'Instrument Serif',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:1rem;line-height:1.6;color:\${colors.muted}">Stratum is not accessible on mobile devices.<br/>Please use a desktop or laptop to access the site.</p></div></div>\`;
                  Object.assign(blockEl.style, {
                    position: "fixed",
                    inset: "0",
                    zIndex: "999999",
                    background: colors.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  });
                  document.documentElement.style.overflow = "hidden";
                  document.documentElement.appendChild(blockEl);
                }
                checkScreen();
                window.addEventListener("resize", checkScreen);
                window.addEventListener("storage", function() { cachedIsDark = null; checkScreen(); });
              })();
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var t = (function() {
                  try { return localStorage.getItem("theme") } catch(e) {}
                })();
                if (t === "dark" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
                  document.documentElement.classList.add("dark");
                }
              })();
            `,
          }}
        />
        <link rel="manifest" href="/manifest.webmanifest" />
        <title>Stratum</title>
        <script
          dangerouslySetInnerHTML={{
            __html: `
          if ("serviceWorker" in navigator && (location.hostname !== "localhost" || location.port !== "5173")) {
            window.addEventListener("load", function(){
              navigator.serviceWorker.register("/sw.js", {scope:"/"});
            });
          }
        `,
          }}
        />
        <Meta />
        <Links />
      </head>
      <body>
        <script>{`window.stratumLocation = "/stratum-engine/";`}</script>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

import { ThemeProvider } from "next-themes"
import { Toaster } from "~/components/ui/sonner"

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <Outlet />
      <Toaster />
    </ThemeProvider>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!"
  let details = "An unexpected error occurred."
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error"
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className="container mx-auto p-4 pt-16">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  )
}
