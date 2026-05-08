import type { Express, Request, Response } from "express";
import { ENV } from "./_core/env";
import { exchangeGoogleCode } from "./_core/googleApi";
import * as db from "./db";
import { sdk } from "./_core/sdk";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";

export function registerGoogleOAuthRoutes(app: Express) {
  app.get("/api/google/callback", async (req: Request, res: Response) => {
    const code = req.query.code as string;
    const state = req.query.state as string;
    const error = req.query.error as string;

    if (error) {
      res.redirect("/?error=google_auth_denied");
      return;
    }

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    try {
      const stateData = JSON.parse(Buffer.from(state, "base64").toString());
      const userId = stateData.userId;

      if (!userId) {
        res.redirect("/?error=invalid_state");
        return;
      }

      const redirectUri = `${ENV.appBaseUrl}/api/google/callback`;
      const tokenData = await exchangeGoogleCode(code, redirectUri);

      await db.upsertGoogleAccount({
        userId,
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: tokenData.expiresAt,
        email: tokenData.email,
        accountName: tokenData.name,
      });

      res.redirect("/settings?tab=integrations&google=connected");
    } catch (err) {
      console.error("[Google OAuth] Callback failed:", err);
      res.redirect("/?error=google_auth_failed");
    }
  });
}
