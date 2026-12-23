import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgPolicy,
  pgRole,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const CATEGORIES = ["laser", "modulator", "photodetector", "amplifier", "filter", "switch"] as const;
export const STATUSES = ["draft", "published"] as const;
export const ROLES = ["viewer", "editor"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];
export type Role = (typeof ROLES)[number];

// Created in drizzle/0000_roles.sql. Both are group roles: nobody can log in as them.
export const viewerRole = pgRole("catalogue_viewer").existing();
export const editorRole = pgRole("catalogue_editor").existing();

export const parts = pgTable(
  "parts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull().unique(),
    partNo: text("part_no").notNull().unique(),
    name: text("name").notNull(),
    maker: text("maker").notNull(),
    category: text("category", { enum: CATEGORIES }).notNull(),
    summary: text("summary").notNull(),
    wavelengthNm: integer("wavelength_nm").notNull(),
    bandwidthGhz: numeric("bandwidth_ghz", { precision: 6, scale: 2, mode: "number" }),
    insertionLossDb: numeric("insertion_loss_db", { precision: 5, scale: 2, mode: "number" }),
    maxPowerMw: integer("max_power_mw").notNull(),
    status: text("status", { enum: STATUSES }).notNull().default("draft"),
    version: integer("version").notNull().default(1),
    updatedBy: text("updated_by").references(() => user.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "parts_category_known",
      sql`${t.category} in ('laser', 'modulator', 'photodetector', 'amplifier', 'filter', 'switch')`,
    ),
    check("parts_status_known", sql`${t.status} in ('draft', 'published')`),
    index("parts_category_idx").on(t.category),
    pgPolicy("viewers read published parts", {
      for: "select",
      to: viewerRole,
      using: sql`${t.status} = 'published'`,
    }),
    pgPolicy("editors read every part", {
      for: "select",
      to: editorRole,
      using: sql`true`,
    }),
    pgPolicy("editors change parts under their own id", {
      for: "update",
      to: editorRole,
      using: sql`true`,
      withCheck: sql`${t.updatedBy} = current_setting('app.user_id', true)`,
    }),
  ],
);

export type Part = typeof parts.$inferSelect;

// The four tables below are Better Auth's core schema, plus `role`.
export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: text("role", { enum: ROLES }).notNull().default("viewer"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [check("user_role_known", sql`${t.role} in ('viewer', 'editor')`)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);
