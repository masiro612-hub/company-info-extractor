import type { Express, Request, Response } from "express";
import { ENV } from "./_core/env";
import * as db from "./db";
import { getInstagramPost } from "./_core/instagramApi";
import { createGbpPost } from "./_core/googleApi";

export function registerInstagramWebhookRoutes(app: Express) {
  // Webhook検証（Facebook/Meta）
  app.get("/api/webhooks/instagram", (req: Request, res: Response) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === ENV.webhookVerifyToken) {
      res.status(200).send(challenge);
    } else {
      res.status(403).send("Forbidden");
    }
  });

  // Webhookイベント受信
  app.post("/api/webhooks/instagram", async (req: Request, res: Response) => {
    res.status(200).send("EVENT_RECEIVED");

    try {
      const body = req.body;
      if (body.object !== "instagram") return;

      for (const entry of body.entry ?? []) {
        for (const change of entry.changes ?? []) {
          if (change.field !== "media") continue;

          const mediaId = change.value?.media_id;
          if (!mediaId) continue;

          // Auto-sync有効な全店舗を探す
          const dbConn = await db.getDb();
          if (!dbConn) continue;

          const { instagramSyncSettings, gbpLocations, instagramAccounts } = await import("../drizzle/schema");
          const { eq } = await import("drizzle-orm");

          const syncConfigs = await dbConn.select({
            settings: instagramSyncSettings,
            location: gbpLocations,
          })
            .from(instagramSyncSettings)
            .innerJoin(gbpLocations, eq(instagramSyncSettings.locationId, gbpLocations.id))
            .where(eq(instagramSyncSettings.autoSync, true));

          for (const { settings, location } of syncConfigs) {
            if (!settings.instagramAccountId || !location.gbpLocationId) continue;

            const alreadySynced = await db.isInstagramPostSynced(location.id, mediaId);
            if (alreadySynced) continue;

            // Instagramアカウント取得
            const igAccounts = await dbConn.select().from(instagramAccounts)
              .where(eq(instagramAccounts.id, settings.instagramAccountId)).limit(1);
            if (!igAccounts[0]) continue;

            // 投稿詳細を取得
            const post = await getInstagramPost(igAccounts[0].accessToken, mediaId);

            // Google Token取得
            const googleAccounts = await dbConn.select()
              .from(await import("../drizzle/schema").then(s => s.googleAccounts))
              .where(eq((await import("../drizzle/schema")).googleAccounts.userId, location.userId))
              .limit(1);

            if (!googleAccounts[0]) continue;

            // GBPに投稿
            const payload: Parameters<typeof createGbpPost>[2] = {
              topicType: settings.postType ?? "STANDARD",
              summary: post.caption?.slice(0, 1500),
            };

            if (post.media_url) {
              payload.media = [{ mediaFormat: "PHOTO", sourceUrl: post.media_url }];
            }

            const gbpPost = await createGbpPost(
              googleAccounts[0].accessToken,
              location.gbpLocationId,
              payload
            );

            await db.createGbpPost({
              locationId: location.id,
              gbpPostId: gbpPost.name,
              postType: settings.postType ?? "STANDARD",
              summary: post.caption,
              mediaUrl: post.media_url,
              instagramMediaId: mediaId,
              status: "published",
              publishedAt: new Date(),
            });

            await db.markInstagramPostSynced({
              locationId: location.id,
              instagramMediaId: mediaId,
            });
          }
        }
      }
    } catch (err) {
      console.error("[Instagram Webhook] Processing failed:", err);
    }
  });
}
