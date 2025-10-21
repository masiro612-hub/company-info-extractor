import { mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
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

// 会社情報テーブル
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
