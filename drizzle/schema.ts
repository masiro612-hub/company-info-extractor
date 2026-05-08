import {
  boolean,
  double,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// 会社情報テーブル（既存）
export const companies = mysqlTable("companies", {
  id: varchar("id", { length: 64 }).primaryKey(),
  url: text("url").notNull(),
  companyName: text("companyName"),
  representative: text("representative"),
  media: text("media"),
  genre: text("genre"),
  address: text("address"),
  phone: text("phone"),
  mobile: text("mobile"),
  instagram: text("instagram"),
  doctorsFile: text("doctorsFile"),
  contactedRepresentative: text("contactedRepresentative"),
  keyPoints: text("keyPoints"),
  userId: varchar("userId", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type Company = typeof companies.$inferSelect;
export type InsertCompany = typeof companies.$inferInsert;

// Googleアカウント（OAuth）
export const googleAccounts = mysqlTable("google_accounts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("userId", { length: 64 }).notNull(),
  accountName: text("accountName"),
  email: text("email"),
  accessToken: text("accessToken").notNull(),
  refreshToken: text("refreshToken"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type GoogleAccount = typeof googleAccounts.$inferSelect;
export type InsertGoogleAccount = typeof googleAccounts.$inferInsert;

// Instagramアカウント（OAuth）
export const instagramAccounts = mysqlTable("instagram_accounts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("userId", { length: 64 }).notNull(),
  instagramUserId: varchar("instagramUserId", { length: 128 }).notNull(),
  username: text("username"),
  accessToken: text("accessToken").notNull(),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type InstagramAccount = typeof instagramAccounts.$inferSelect;
export type InsertInstagramAccount = typeof instagramAccounts.$inferInsert;

// GBP店舗
export const gbpLocations = mysqlTable("gbp_locations", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("userId", { length: 64 }).notNull(),
  googleAccountId: varchar("googleAccountId", { length: 64 }),
  locationName: text("locationName").notNull(),
  gbpLocationId: text("gbpLocationId"), // e.g. "accounts/123/locations/456"
  gbpAccountId: text("gbpAccountId"),   // e.g. "accounts/123"
  address: text("address"),
  phone: text("phone"),
  website: text("website"),
  primaryCategory: text("primaryCategory"),
  description: text("description"),
  regularHours: text("regularHours"), // JSON string
  specialHours: text("specialHours"), // JSON string
  lat: double("lat"),
  lng: double("lng"),
  photoUrl: text("photoUrl"),
  isActive: boolean("isActive").default(true),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type GbpLocation = typeof gbpLocations.$inferSelect;
export type InsertGbpLocation = typeof gbpLocations.$inferInsert;

// GBP投稿
export const gbpPosts = mysqlTable("gbp_posts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  locationId: varchar("locationId", { length: 64 }).notNull(),
  gbpPostId: text("gbpPostId"),
  postType: mysqlEnum("postType", ["STANDARD", "EVENT", "OFFER", "ALERT"]).default("STANDARD"),
  summary: text("summary"),
  mediaUrl: text("mediaUrl"),
  mediaType: mysqlEnum("mediaType", ["PHOTO", "VIDEO"]).default("PHOTO"),
  callToActionType: text("callToActionType"),
  callToActionUrl: text("callToActionUrl"),
  eventTitle: text("eventTitle"),
  eventStartDate: text("eventStartDate"),
  eventEndDate: text("eventEndDate"),
  offerTitle: text("offerTitle"),
  offerCouponCode: text("offerCouponCode"),
  instagramMediaId: text("instagramMediaId"),
  status: mysqlEnum("status", ["draft", "published", "failed"]).default("draft"),
  publishedAt: timestamp("publishedAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type GbpPost = typeof gbpPosts.$inferSelect;
export type InsertGbpPost = typeof gbpPosts.$inferInsert;

// GBP口コミ（キャッシュ）
export const gbpReviews = mysqlTable("gbp_reviews", {
  id: varchar("id", { length: 64 }).primaryKey(),
  locationId: varchar("locationId", { length: 64 }).notNull(),
  gbpReviewId: text("gbpReviewId"),
  reviewerName: text("reviewerName"),
  reviewerPhotoUrl: text("reviewerPhotoUrl"),
  starRating: mysqlEnum("starRating", ["ONE", "TWO", "THREE", "FOUR", "FIVE"]),
  comment: text("comment"),
  replyText: text("replyText"),
  replyUpdatedAt: timestamp("replyUpdatedAt"),
  createTime: timestamp("createTime"),
  updateTime: timestamp("updateTime"),
  syncedAt: timestamp("syncedAt").defaultNow(),
});

export type GbpReview = typeof gbpReviews.$inferSelect;
export type InsertGbpReview = typeof gbpReviews.$inferInsert;

// Instagram連携設定
export const instagramSyncSettings = mysqlTable("instagram_sync_settings", {
  id: varchar("id", { length: 64 }).primaryKey(),
  locationId: varchar("locationId", { length: 64 }).notNull(),
  instagramAccountId: varchar("instagramAccountId", { length: 64 }),
  autoSync: boolean("autoSync").default(false),
  postType: mysqlEnum("postType", ["STANDARD", "EVENT", "OFFER"]).default("STANDARD"),
  addHashtags: boolean("addHashtags").default(true),
  lastSyncedAt: timestamp("lastSyncedAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export type InstagramSyncSetting = typeof instagramSyncSettings.$inferSelect;
export type InsertInstagramSyncSetting = typeof instagramSyncSettings.$inferInsert;

// Instagramからの同期済み投稿追跡
export const instagramSyncedPosts = mysqlTable("instagram_synced_posts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  locationId: varchar("locationId", { length: 64 }).notNull(),
  instagramMediaId: varchar("instagramMediaId", { length: 128 }).notNull(),
  gbpPostId: varchar("gbpPostId", { length: 64 }),
  syncedAt: timestamp("syncedAt").defaultNow(),
});

export type InstagramSyncedPost = typeof instagramSyncedPosts.$inferSelect;
export type InsertInstagramSyncedPost = typeof instagramSyncedPosts.$inferInsert;
