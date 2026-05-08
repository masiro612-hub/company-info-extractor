import { eq, and, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { nanoid } from "nanoid";
import {
  users, InsertUser,
  companies, InsertCompany, Company,
  googleAccounts, InsertGoogleAccount, GoogleAccount,
  instagramAccounts, InsertInstagramAccount, InstagramAccount,
  gbpLocations, InsertGbpLocation, GbpLocation,
  gbpPosts, InsertGbpPost, GbpPost,
  gbpReviews, InsertGbpReview, GbpReview,
  instagramSyncSettings, InsertInstagramSyncSetting, InstagramSyncSetting,
  instagramSyncedPosts, InsertInstagramSyncedPost,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ==================== Users ====================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.id) throw new Error("User ID is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  const values: InsertUser = { id: user.id };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value === undefined) continue;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }

  if (user.role === undefined && user.id === ENV.ownerId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUser(id: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

// ==================== Companies ====================

export async function createCompany(data: Omit<InsertCompany, "id">): Promise<Company> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const id = nanoid();
  await db.insert(companies).values({ ...data, id });
  const result = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  return result[0];
}

export async function updateCompany(id: string, data: Partial<InsertCompany>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(companies).set(data).where(eq(companies.id, id));
  const result = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  return result[0];
}

export async function getCompany(id: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  return result[0];
}

export async function getUserCompanies(userId: string) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(companies).where(eq(companies.userId, userId));
}

export async function deleteCompany(id: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(companies).where(eq(companies.id, id));
}

// ==================== Google Accounts ====================

export async function upsertGoogleAccount(data: Omit<InsertGoogleAccount, "id"> & { id?: string }): Promise<GoogleAccount> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Check existing
  const existing = await db.select().from(googleAccounts)
    .where(eq(googleAccounts.userId, data.userId)).limit(1);

  if (existing.length > 0) {
    await db.update(googleAccounts).set({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken ?? existing[0].refreshToken,
      expiresAt: data.expiresAt,
      accountName: data.accountName,
      email: data.email,
      updatedAt: new Date(),
    }).where(eq(googleAccounts.userId, data.userId));
    const updated = await db.select().from(googleAccounts).where(eq(googleAccounts.userId, data.userId)).limit(1);
    return updated[0];
  }

  const id = nanoid();
  await db.insert(googleAccounts).values({ ...data, id });
  const result = await db.select().from(googleAccounts).where(eq(googleAccounts.id, id)).limit(1);
  return result[0];
}

export async function getGoogleAccount(userId: string): Promise<GoogleAccount | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(googleAccounts).where(eq(googleAccounts.userId, userId)).limit(1);
  return result[0];
}

export async function deleteGoogleAccount(userId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(googleAccounts).where(eq(googleAccounts.userId, userId));
}

// ==================== Instagram Accounts ====================

export async function upsertInstagramAccount(data: Omit<InsertInstagramAccount, "id"> & { id?: string }): Promise<InstagramAccount> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await db.select().from(instagramAccounts)
    .where(eq(instagramAccounts.userId, data.userId)).limit(1);

  if (existing.length > 0) {
    await db.update(instagramAccounts).set({
      instagramUserId: data.instagramUserId,
      username: data.username,
      accessToken: data.accessToken,
      expiresAt: data.expiresAt,
      updatedAt: new Date(),
    }).where(eq(instagramAccounts.userId, data.userId));
    const updated = await db.select().from(instagramAccounts).where(eq(instagramAccounts.userId, data.userId)).limit(1);
    return updated[0];
  }

  const id = nanoid();
  await db.insert(instagramAccounts).values({ ...data, id });
  const result = await db.select().from(instagramAccounts).where(eq(instagramAccounts.id, id)).limit(1);
  return result[0];
}

export async function getInstagramAccount(userId: string): Promise<InstagramAccount | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(instagramAccounts).where(eq(instagramAccounts.userId, userId)).limit(1);
  return result[0];
}

export async function deleteInstagramAccount(userId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(instagramAccounts).where(eq(instagramAccounts.userId, userId));
}

// ==================== GBP Locations ====================

export async function createGbpLocation(data: Omit<InsertGbpLocation, "id">): Promise<GbpLocation> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const id = nanoid();
  await db.insert(gbpLocations).values({ ...data, id });
  const result = await db.select().from(gbpLocations).where(eq(gbpLocations.id, id)).limit(1);
  return result[0];
}

export async function updateGbpLocation(id: string, data: Partial<InsertGbpLocation>): Promise<GbpLocation | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(gbpLocations).set({ ...data, updatedAt: new Date() }).where(eq(gbpLocations.id, id));
  const result = await db.select().from(gbpLocations).where(eq(gbpLocations.id, id)).limit(1);
  return result[0];
}

export async function getGbpLocation(id: string): Promise<GbpLocation | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(gbpLocations).where(eq(gbpLocations.id, id)).limit(1);
  return result[0];
}

export async function getUserGbpLocations(userId: string): Promise<GbpLocation[]> {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(gbpLocations).where(
    and(eq(gbpLocations.userId, userId), eq(gbpLocations.isActive, true))
  );
}

export async function deleteGbpLocation(id: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(gbpLocations).set({ isActive: false }).where(eq(gbpLocations.id, id));
}

// ==================== GBP Posts ====================

export async function createGbpPost(data: Omit<InsertGbpPost, "id">): Promise<GbpPost> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const id = nanoid();
  await db.insert(gbpPosts).values({ ...data, id });
  const result = await db.select().from(gbpPosts).where(eq(gbpPosts.id, id)).limit(1);
  return result[0];
}

export async function updateGbpPost(id: string, data: Partial<InsertGbpPost>): Promise<GbpPost | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(gbpPosts).set({ ...data, updatedAt: new Date() }).where(eq(gbpPosts.id, id));
  const result = await db.select().from(gbpPosts).where(eq(gbpPosts.id, id)).limit(1);
  return result[0];
}

export async function getLocationPosts(locationId: string): Promise<GbpPost[]> {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(gbpPosts).where(eq(gbpPosts.locationId, locationId)).orderBy(desc(gbpPosts.createdAt));
}

export async function deleteGbpPostById(id: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(gbpPosts).where(eq(gbpPosts.id, id));
}

// ==================== GBP Reviews ====================

export async function upsertGbpReview(data: Omit<InsertGbpReview, "id"> & { id?: string }): Promise<GbpReview> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (data.gbpReviewId) {
    const existing = await db.select().from(gbpReviews)
      .where(eq(gbpReviews.gbpReviewId, data.gbpReviewId)).limit(1);

    if (existing.length > 0) {
      await db.update(gbpReviews).set({
        ...data,
        syncedAt: new Date(),
      }).where(eq(gbpReviews.gbpReviewId, data.gbpReviewId));
      const updated = await db.select().from(gbpReviews).where(eq(gbpReviews.gbpReviewId, data.gbpReviewId)).limit(1);
      return updated[0];
    }
  }

  const id = data.id ?? nanoid();
  await db.insert(gbpReviews).values({ ...data, id });
  const result = await db.select().from(gbpReviews).where(eq(gbpReviews.id, id)).limit(1);
  return result[0];
}

export async function getLocationReviews(locationId: string): Promise<GbpReview[]> {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(gbpReviews).where(eq(gbpReviews.locationId, locationId))
    .orderBy(desc(gbpReviews.createTime));
}

export async function updateReviewReply(id: string, replyText: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(gbpReviews).set({
    replyText,
    replyUpdatedAt: new Date(),
  }).where(eq(gbpReviews.id, id));
}

// ==================== Instagram Sync Settings ====================

export async function getOrCreateSyncSettings(locationId: string): Promise<InstagramSyncSetting> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await db.select().from(instagramSyncSettings)
    .where(eq(instagramSyncSettings.locationId, locationId)).limit(1);

  if (existing.length > 0) return existing[0];

  const id = nanoid();
  await db.insert(instagramSyncSettings).values({ id, locationId });
  const result = await db.select().from(instagramSyncSettings).where(eq(instagramSyncSettings.id, id)).limit(1);
  return result[0];
}

export async function updateSyncSettings(locationId: string, data: Partial<InsertInstagramSyncSetting>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(instagramSyncSettings).set({ ...data, updatedAt: new Date() })
    .where(eq(instagramSyncSettings.locationId, locationId));
}

// ==================== Instagram Synced Posts ====================

export async function isInstagramPostSynced(locationId: string, instagramMediaId: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select().from(instagramSyncedPosts).where(
    and(
      eq(instagramSyncedPosts.locationId, locationId),
      eq(instagramSyncedPosts.instagramMediaId, instagramMediaId)
    )
  ).limit(1);
  return result.length > 0;
}

export async function markInstagramPostSynced(data: Omit<InsertInstagramSyncedPost, "id">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const id = nanoid();
  await db.insert(instagramSyncedPosts).values({ ...data, id });
}
