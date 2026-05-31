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
  return []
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
        <title>Stratum</title>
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

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <Outlet />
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
