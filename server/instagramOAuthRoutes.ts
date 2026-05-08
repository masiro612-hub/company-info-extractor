import type { Express, Request, Response } from "express";
import { ENV } from "./_core/env";
import { exchangeInstagramCode, exchangeForLongLivedToken } from "./_core/instagramApi";
import * as db from "./db";

export function registerInstagramOAuthRoutes(app: Express) {
  app.get("/api/instagram/callback", async (req: Request, res: Response) => {
    const code = req.query.code as string;
    const state = req.query.state as string;
    const error = req.query.error as string;

    if (error) {
      res.redirect("/settings?tab=integrations&error=instagram_denied");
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
        res.redirect("/settings?tab=integrations&error=invalid_state");
        return;
      }

      const redirectUri = `${ENV.appBaseUrl}/api/instagram/callback`;
      const tokenData = await exchangeInstagramCode(code, redirectUri);

      // 長期トークンに交換
      const longLivedToken = await exchangeForLongLivedToken(tokenData.accessToken);

      await db.upsertInstagramAccount({
        userId,
        instagramUserId: tokenData.userId,
        username: tokenData.username,
        accessToken: longLivedToken.accessToken,
        expiresAt: longLivedToken.expiresAt,
      });

      res.redirect("/settings?tab=integrations&instagram=connected");
    } catch (err) {
      console.error("[Instagram OAuth] Callback failed:", err);
      res.redirect("/settings?tab=integrations&error=instagram_failed");
    }
  });
}
