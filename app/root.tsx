import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
} from "react-router"

if (typeof window !== "undefined") {
  const IGNORED_MESSAGES = [
    "Hey developer",
    "Skipping URL correction",
    "incorrect position in the NameTree",
    "willReadFrequently",
    "Download the React DevTools"
  ];

  const patchConsole = (method: "log" | "warn" | "error" | "info" | "debug") => {
    const original = console[method];
    console[method] = (...args: unknown[]) => {
      const msg = args.map(arg => {
        try {
          return typeof arg === "string" ? arg : JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }).join(" ");

      if (IGNORED_MESSAGES.some(pattern => msg.includes(pattern))) {
        return;
      }
      original.apply(console, args);
    };
  };

  patchConsole("log");
  patchConsole("warn");
  patchConsole("error");
  patchConsole("info");
  patchConsole("debug");
}

import type { Route } from "./+types/root"
import "./app.css"

export function links() {
  return []
}

export function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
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
