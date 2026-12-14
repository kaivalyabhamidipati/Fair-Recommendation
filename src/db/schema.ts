import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('consumer'), // 'consumer' | 'seller' | 'admin'
  consumerSegment: text('consumer_segment').notNull().default('mainstream'), // 'mainstream' | 'niche' | 'new_user'
  createdAt: timestamp('created_at').defaultNow(),
});

export const sellers = pgTable('sellers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  storeName: text('store_name').notNull(),
  tier: text('tier').notNull().default('new'), // 'popular' | 'small' | 'new'
  location: text('location').notNull().default('Portland, OR'),
  bio: text('bio').notNull().default(''),
  exposureCount: integer('exposure_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellers.id)
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  priceCents: integer('price_cents').notNull(),
  stock: integer('stock').notNull().default(25),
  imageUrl: text('image_url').notNull().default(''),
  visualStyle: text('visual_style').notNull().default('stone'),
  basePopularity: doublePrecision('base_popularity').notNull().default(0.5),
  createdAt: timestamp('created_at').defaultNow(),
});

export const interactions = pgTable('interactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  interactionType: text('interaction_type').notNull(), // 'view' | 'click' | 'cart' | 'purchase'
  weight: doublePrecision('weight').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  sellerProfile: one(sellers, {
    fields: [users.id],
    references: [sellers.userId],
  }),
  interactions: many(interactions),
  reviews: many(reviews),
}));

export const sellersRelations = relations(sellers, ({ one, many }) => ({
  owner: one(users, {
    fields: [sellers.userId],
    references: [users.id],
  }),
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  seller: one(sellers, {
    fields: [products.sellerId],
    references: [sellers.id],
  }),
  interactions: many(interactions),
  reviews: many(reviews),
}));

export const interactionsRelations = relations(interactions, ({ one }) => ({
  user: one(users, {
    fields: [interactions.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [interactions.productId],
    references: [products.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [reviews.productId],
    references: [products.id],
  }),
}));
