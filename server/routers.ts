import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { ENV } from "./_core/env";
import {
  getGoogleAuthUrl,
  exchangeGoogleCode,
  refreshGoogleToken,
  listGbpAccounts,
  listGbpLocations,
  getGbpLocation,
  updateGbpLocation as updateGbpLocationApi,
  listGbpPosts,
  createGbpPost,
  deleteGbpPost as deleteGbpPostApi,
  listGbpReviews,
  replyToGbpReview,
  getGbpInsights,
  listGbpQuestions,
  answerGbpQuestion,
  listGbpMedia,
  createGbpMedia,
  deleteGbpMedia,
} from "./_core/googleApi";
import {
  getInstagramAuthUrl,
  exchangeInstagramCode,
  exchangeForLongLivedToken,
  getInstagramMedia,
} from "./_core/instagramApi";

// アクセストークンを取得（必要なら更新）
async function getValidGoogleToken(userId: string): Promise<string> {
  const account = await db.getGoogleAccount(userId);
  if (!account) throw new TRPCError({ code: "UNAUTHORIZED", message: "Googleアカウントが連携されていません" });

  const now = new Date();
  const expiresAt = account.expiresAt ? new Date(account.expiresAt) : now;
  if (expiresAt <= new Date(now.getTime() + 5 * 60 * 1000) && account.refreshToken) {
    const refreshed = await refreshGoogleToken(account.refreshToken);
    await db.upsertGoogleAccount({
      userId,
      accessToken: refreshed.accessToken,
      expiresAt: refreshed.expiresAt,
      refreshToken: account.refreshToken,
    });
    return refreshed.accessToken;
  }

  return account.accessToken;
}

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ==================== Google OAuth ====================
  google: router({
    getAuthUrl: protectedProcedure.query(({ ctx }) => {
      const redirectUri = `${ENV.appBaseUrl}/api/google/callback`;
      const state = Buffer.from(JSON.stringify({ userId: ctx.user.id })).toString("base64");
      return { url: getGoogleAuthUrl(redirectUri, state) };
    }),

    getAccount: protectedProcedure.query(async ({ ctx }) => {
      return await db.getGoogleAccount(ctx.user.id);
    }),

    disconnect: protectedProcedure.mutation(async ({ ctx }) => {
      await db.deleteGoogleAccount(ctx.user.id);
      return { success: true };
    }),

    listAccounts: protectedProcedure.query(async ({ ctx }) => {
      const accessToken = await getValidGoogleToken(ctx.user.id);
      return await listGbpAccounts(accessToken);
    }),
  }),

  // ==================== Instagram OAuth ====================
  instagram: router({
    getAuthUrl: protectedProcedure.query(({ ctx }) => {
      const redirectUri = `${ENV.appBaseUrl}/api/instagram/callback`;
      const state = Buffer.from(JSON.stringify({ userId: ctx.user.id })).toString("base64");
      return { url: getInstagramAuthUrl(redirectUri, state) };
    }),

    getAccount: protectedProcedure.query(async ({ ctx }) => {
      return await db.getInstagramAccount(ctx.user.id);
    }),

    disconnect: protectedProcedure.mutation(async ({ ctx }) => {
      await db.deleteInstagramAccount(ctx.user.id);
      return { success: true };
    }),

    // Instagram投稿一覧取得
    getPosts: protectedProcedure
      .input(z.object({ limit: z.number().default(20) }))
      .query(async ({ ctx, input }) => {
        const account = await db.getInstagramAccount(ctx.user.id);
        if (!account) throw new TRPCError({ code: "UNAUTHORIZED", message: "Instagramアカウントが連携されていません" });
        return await getInstagramMedia(account.accessToken, account.instagramUserId, input.limit);
      }),

    // Instagram → GBP 手動同期
    syncPostToGbp: protectedProcedure
      .input(z.object({
        locationId: z.string(),
        instagramMediaId: z.string(),
        caption: z.string().optional(),
        mediaUrl: z.string().optional(),
        postType: z.enum(["STANDARD", "EVENT", "OFFER"]).default("STANDARD"),
      }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location) throw new TRPCError({ code: "NOT_FOUND", message: "店舗が見つかりません" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const alreadySynced = await db.isInstagramPostSynced(input.locationId, input.instagramMediaId);
        if (alreadySynced) throw new TRPCError({ code: "CONFLICT", message: "この投稿はすでに同期済みです" });

        const accessToken = await getValidGoogleToken(ctx.user.id);

        const postPayload: Parameters<typeof createGbpPost>[2] = {
          topicType: input.postType,
          summary: input.caption?.slice(0, 1500),
        };

        if (input.mediaUrl) {
          postPayload.media = [{ mediaFormat: "PHOTO", sourceUrl: input.mediaUrl }];
        }

        let gbpPostId: string | undefined;
        if (location.gbpLocationId) {
          const gbpPost = await createGbpPost(accessToken, location.gbpLocationId, postPayload);
          gbpPostId = gbpPost.name;
        }

        const post = await db.createGbpPost({
          locationId: input.locationId,
          gbpPostId,
          postType: input.postType,
          summary: input.caption,
          mediaUrl: input.mediaUrl,
          instagramMediaId: input.instagramMediaId,
          status: gbpPostId ? "published" : "draft",
          publishedAt: gbpPostId ? new Date() : undefined,
        });

        await db.markInstagramPostSynced({
          locationId: input.locationId,
          instagramMediaId: input.instagramMediaId,
          gbpPostId: post.id,
        });

        return post;
      }),
  }),

  // ==================== GBP Locations ====================
  locations: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await db.getUserGbpLocations(ctx.user.id);
    }),

    get: protectedProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.id);
        if (!location) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        return location;
      }),

    create: protectedProcedure
      .input(z.object({
        locationName: z.string().min(1),
        gbpLocationId: z.string().optional(),
        gbpAccountId: z.string().optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        website: z.string().optional(),
        primaryCategory: z.string().optional(),
        description: z.string().optional(),
        regularHours: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        photoUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const googleAccount = await db.getGoogleAccount(ctx.user.id);
        return await db.createGbpLocation({
          ...input,
          userId: ctx.user.id,
          googleAccountId: googleAccount?.id,
        });
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.string(),
        locationName: z.string().optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        website: z.string().optional(),
        primaryCategory: z.string().optional(),
        description: z.string().optional(),
        regularHours: z.string().optional(),
        specialHours: z.string().optional(),
        photoUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        const location = await db.getGbpLocation(id);
        if (!location) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        return await db.updateGbpLocation(id, data);
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.id);
        if (!location) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        await db.deleteGbpLocation(input.id);
        return { success: true };
      }),

    // GBPから店舗一覧を取得してDBに同期
    syncFromGoogle: protectedProcedure
      .input(z.object({ gbpAccountId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const accessToken = await getValidGoogleToken(ctx.user.id);
        const locations = await listGbpLocations(accessToken, input.gbpAccountId);
        const synced = [];

        for (const loc of locations) {
          const address = loc.storefrontAddress
            ? [
                loc.storefrontAddress.addressLines?.join(" "),
                loc.storefrontAddress.locality,
                loc.storefrontAddress.administrativeArea,
              ].filter(Boolean).join(", ")
            : undefined;

          const created = await db.createGbpLocation({
            userId: ctx.user.id,
            locationName: loc.title,
            gbpLocationId: loc.name,
            gbpAccountId: input.gbpAccountId,
            address,
            phone: loc.phoneNumbers?.primaryPhone,
            website: loc.websiteUri,
            primaryCategory: loc.categories?.primaryCategory?.displayName,
            description: loc.profile?.description,
            regularHours: loc.regularHours ? JSON.stringify(loc.regularHours) : undefined,
            lat: loc.latlng?.latitude,
            lng: loc.latlng?.longitude,
          });
          synced.push(created);
        }

        return synced;
      }),

    // GBPからリアルタイムで最新情報を取得
    fetchFromGbp: protectedProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.id);
        if (!location?.gbpLocationId) return null;
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await getGbpLocation(accessToken, location.gbpLocationId);
      }),

    // GBPの店舗設定を更新
    updateGbpSettings: protectedProcedure
      .input(z.object({
        id: z.string(),
        title: z.string().optional(),
        description: z.string().optional(),
        phone: z.string().optional(),
        website: z.string().optional(),
        regularHours: z.any().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.id);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        const updateData: Record<string, unknown> = {};
        const updateMaskFields: string[] = [];

        if (input.title) { updateData.title = input.title; updateMaskFields.push("title"); }
        if (input.description) { updateData.profile = { description: input.description }; updateMaskFields.push("profile.description"); }
        if (input.phone) { updateData.phoneNumbers = { primaryPhone: input.phone }; updateMaskFields.push("phoneNumbers.primaryPhone"); }
        if (input.website) { updateData.websiteUri = input.website; updateMaskFields.push("websiteUri"); }
        if (input.regularHours) { updateData.regularHours = input.regularHours; updateMaskFields.push("regularHours"); }

        const updated = await updateGbpLocationApi(
          accessToken,
          location.gbpLocationId,
          updateMaskFields.join(","),
          updateData
        );

        // ローカルDBも更新
        await db.updateGbpLocation(input.id, {
          locationName: input.title ?? location.locationName,
          description: input.description,
          phone: input.phone,
          website: input.website,
          regularHours: input.regularHours ? JSON.stringify(input.regularHours) : undefined,
        });

        return updated;
      }),
  }),

  // ==================== GBP Posts ====================
  posts: router({
    list: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        return await db.getLocationPosts(input.locationId);
      }),

    listFromGbp: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) return [];
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await listGbpPosts(accessToken, location.gbpLocationId);
      }),

    create: protectedProcedure
      .input(z.object({
        locationId: z.string(),
        postType: z.enum(["STANDARD", "EVENT", "OFFER", "ALERT"]).default("STANDARD"),
        summary: z.string().optional(),
        mediaUrl: z.string().optional(),
        callToActionType: z.string().optional(),
        callToActionUrl: z.string().optional(),
        eventTitle: z.string().optional(),
        eventStartDate: z.string().optional(),
        eventEndDate: z.string().optional(),
        offerTitle: z.string().optional(),
        offerCouponCode: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const { locationId, ...postData } = input;

        // GBPに実際に投稿
        let gbpPostId: string | undefined;
        if (location.gbpLocationId) {
          const accessToken = await getValidGoogleToken(ctx.user.id);
          const payload: Parameters<typeof createGbpPost>[2] = {
            topicType: input.postType,
            summary: input.summary,
          };

          if (input.mediaUrl) {
            payload.media = [{ mediaFormat: "PHOTO", sourceUrl: input.mediaUrl }];
          }

          if (input.callToActionType && input.callToActionUrl) {
            payload.callToAction = { actionType: input.callToActionType, url: input.callToActionUrl };
          }

          const gbpPost = await createGbpPost(accessToken, location.gbpLocationId, payload);
          gbpPostId = gbpPost.name;
        }

        return await db.createGbpPost({
          locationId,
          ...postData,
          gbpPostId,
          status: gbpPostId ? "published" : "draft",
          publishedAt: gbpPostId ? new Date() : undefined,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const posts = await db.getLocationPosts(""); // need to get post by id
        // get post directly
        const db2 = await db.getDb();
        if (!db2) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        const { gbpPosts: postsTable } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const post = await db2.select().from(postsTable).where(eq(postsTable.id, input.id)).limit(1);

        if (!post[0]) throw new TRPCError({ code: "NOT_FOUND" });

        const location = await db.getGbpLocation(post[0].locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        // GBPから削除
        if (post[0].gbpPostId && location?.gbpLocationId) {
          const accessToken = await getValidGoogleToken(ctx.user.id);
          await deleteGbpPostApi(accessToken, post[0].gbpPostId);
        }

        await db.deleteGbpPostById(input.id);
        return { success: true };
      }),
  }),

  // ==================== GBP Reviews ====================
  reviews: router({
    list: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        return await db.getLocationReviews(input.locationId);
      }),

    sync: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        const data = await listGbpReviews(accessToken, location.gbpLocationId);
        const reviews = data.reviews ?? [];

        for (const review of reviews) {
          const starMap: Record<string, "ONE" | "TWO" | "THREE" | "FOUR" | "FIVE"> = {
            ONE: "ONE", TWO: "TWO", THREE: "THREE", FOUR: "FOUR", FIVE: "FIVE",
          };
          await db.upsertGbpReview({
            locationId: input.locationId,
            gbpReviewId: review.name,
            reviewerName: review.reviewer?.displayName,
            reviewerPhotoUrl: review.reviewer?.profilePhotoUrl,
            starRating: starMap[review.starRating] ?? "FIVE",
            comment: review.comment,
            replyText: review.reviewReply?.comment,
            replyUpdatedAt: review.reviewReply?.updateTime ? new Date(review.reviewReply.updateTime) : undefined,
            createTime: review.createTime ? new Date(review.createTime) : undefined,
            updateTime: review.updateTime ? new Date(review.updateTime) : undefined,
          });
        }

        return { synced: reviews.length };
      }),

    reply: protectedProcedure
      .input(z.object({
        reviewId: z.string(),
        comment: z.string().min(1),
      }))
      .mutation(async ({ ctx, input }) => {
        const db2 = await db.getDb();
        if (!db2) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        const { gbpReviews: reviewsTable } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const review = await db2.select().from(reviewsTable).where(eq(reviewsTable.id, input.reviewId)).limit(1);
        if (!review[0]) throw new TRPCError({ code: "NOT_FOUND" });

        const location = await db.getGbpLocation(review[0].locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        if (review[0].gbpReviewId) {
          const accessToken = await getValidGoogleToken(ctx.user.id);
          await replyToGbpReview(accessToken, review[0].gbpReviewId, input.comment);
        }

        await db.updateReviewReply(input.reviewId, input.comment);
        return { success: true };
      }),
  }),

  // ==================== Insights ====================
  insights: router({
    get: protectedProcedure
      .input(z.object({
        locationId: z.string(),
        year: z.number(),
        month: z.number(),
      }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);

        // 今年のデータ
        const currentStart = { year: input.year, month: input.month, day: 1 };
        const lastDayOfMonth = new Date(input.year, input.month, 0).getDate();
        const currentEnd = { year: input.year, month: input.month, day: lastDayOfMonth };

        // 前年同月のデータ
        const prevStart = { year: input.year - 1, month: input.month, day: 1 };
        const prevEnd = { year: input.year - 1, month: input.month, day: lastDayOfMonth };

        const [current, previous] = await Promise.all([
          getGbpInsights(accessToken, location.gbpLocationId, currentStart, currentEnd),
          getGbpInsights(accessToken, location.gbpLocationId, prevStart, prevEnd),
        ]);

        return { current, previous };
      }),
  }),

  // ==================== Q&A ====================
  questions: router({
    list: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) return { questions: [] };
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await listGbpQuestions(accessToken, location.gbpLocationId);
      }),

    answer: protectedProcedure
      .input(z.object({ locationId: z.string(), questionName: z.string(), text: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await answerGbpQuestion(accessToken, input.questionName, input.text);
      }),
  }),

  // ==================== Photos ====================
  photos: router({
    list: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) return [];
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await listGbpMedia(accessToken, location.gbpLocationId);
      }),

    upload: protectedProcedure
      .input(z.object({
        locationId: z.string(),
        sourceUrl: z.string().url(),
        category: z.string().default("ADDITIONAL"),
      }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        return await createGbpMedia(accessToken, location.gbpLocationId, "PHOTO", input.sourceUrl, input.category);
      }),

    delete: protectedProcedure
      .input(z.object({ locationId: z.string(), mediaName: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (!location?.gbpLocationId) throw new TRPCError({ code: "NOT_FOUND" });
        if (location.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const accessToken = await getValidGoogleToken(ctx.user.id);
        await deleteGbpMedia(accessToken, input.mediaName);
        return { success: true };
      }),
  }),

  // ==================== Instagram Sync Settings ====================
  syncSettings: router({
    get: protectedProcedure
      .input(z.object({ locationId: z.string() }))
      .query(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        return await db.getOrCreateSyncSettings(input.locationId);
      }),

    update: protectedProcedure
      .input(z.object({
        locationId: z.string(),
        autoSync: z.boolean().optional(),
        postType: z.enum(["STANDARD", "EVENT", "OFFER"]).optional(),
        addHashtags: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const location = await db.getGbpLocation(input.locationId);
        if (location?.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

        const { locationId, ...data } = input;
        const igAccount = await db.getInstagramAccount(ctx.user.id);

        await db.updateSyncSettings(locationId, {
          ...data,
          instagramAccountId: igAccount?.id,
        });

        return await db.getOrCreateSyncSettings(locationId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
