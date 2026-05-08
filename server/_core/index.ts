import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { uploadMiddleware, handleUpload } from "../uploadHandler";
import { registerGoogleOAuthRoutes } from "../googleOAuthRoutes";
import { registerInstagramOAuthRoutes } from "../instagramOAuthRoutes";
import { registerInstagramWebhookRoutes } from "../instagramWebhookRoutes";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const tester = net.createServer()
      .once("error", () => resolve(false))
      .once("listening", () => {
        tester.once("close", () => resolve(true)).close();
      })
      .listen(port);
  });
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Platform OAuth
  registerOAuthRoutes(app);

  // Google Business Profile OAuth
  registerGoogleOAuthRoutes(app);

  // Instagram OAuth
  registerInstagramOAuthRoutes(app);

  // Instagram Webhooks
  registerInstagramWebhookRoutes(app);

  // File upload endpoint
  app.post("/api/upload", uploadMiddleware, handleUpload);

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  let port = preferredPort;

  if (process.env.NODE_ENV === "development") {
    const available = await isPortAvailable(preferredPort);
    if (!available) {
      for (let p = preferredPort + 1; p < preferredPort + 20; p++) {
        if (await isPortAvailable(p)) {
          port = p;
          console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
          break;
        }
      }
    }
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
