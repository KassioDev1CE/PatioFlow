import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  hmrGate: process.env.DISABLE_HMR !== "true",
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "lucide-react",
        "sonner",
        "@supabase/supabase-js",
        "@tanstack/react-query",
        "class-variance-authority",
        "clsx",
        "tailwind-merge",
        "zod",
        "jspdf",
        "qrcode",
        "@radix-ui/react-label",
        "@radix-ui/react-slot",
        "@radix-ui/react-tabs",
        "@radix-ui/react-dialog",
        "@radix-ui/react-alert-dialog",
        "@radix-ui/react-popover",
        "@radix-ui/react-select",
        "@radix-ui/react-tooltip",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      hmr: process.env.DISABLE_HMR !== "true",
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  },
});
