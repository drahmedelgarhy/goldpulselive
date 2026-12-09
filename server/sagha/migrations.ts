import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';

export interface SaghaMigrationDefinition {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
}

export interface AppliedSaghaMigration {
  version: number;
  name: string;
  checksum: string;
  applied_at: string;
}

export const SAGHA_MIGRATIONS: SaghaMigrationDefinition[] = [
  {
    version: 1,
    name: '001_initial_sagha_schema',
    upSql: `
      CREATE TABLE IF NOT EXISTS sagha_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_by TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sagha_locations (
        id INTEGER PRIMARY KEY,
        parent_id INTEGER REFERENCES sagha_locations(id) ON DELETE RESTRICT,
        level TEXT NOT NULL CHECK(level IN ('governorate','city','district')),
        slug TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_loc_parent
        ON sagha_locations(parent_id, level, is_active);

      CREATE TABLE IF NOT EXISTS sagha_categories (
        id TEXT PRIMARY KEY,
        scope TEXT NOT NULL DEFAULT 'both' CHECK(scope IN ('both','used','store','bullion')),
        slug TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT NOT NULL,
        icon TEXT,
        sort_order INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS sagha_used_listings (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        piece_type TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        asking_price_egp REAL NOT NULL CHECK(asking_price_egp > 0),
        making_fee_egp REAL DEFAULT 0,
        item_condition TEXT NOT NULL DEFAULT 'excellent',
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        contact_phone TEXT,
        contact_whatsapp TEXT,
        show_phone INTEGER DEFAULT 1,
        show_whatsapp INTEGER DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('draft','pending_review','approved','rejected','published','sold','expired','suspended')),
        moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('not_submitted','pending','approved','rejected','suspended')),
        rejection_reason TEXT,
        reviewed_by TEXT,
        reviewed_at TEXT,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        published_at TEXT,
        expires_at TEXT,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_public
        ON sagha_used_listings(status, deleted_at, governorate_id, city_id, district_id, karat, asking_price_egp, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_user
        ON sagha_used_listings(user_id, deleted_at, created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_listing_images (
        id TEXT PRIMARY KEY,
        listing_id TEXT NOT NULL REFERENCES sagha_used_listings(id) ON DELETE CASCADE,
        image_url TEXT NOT NULL,
        width INTEGER,
        height INTEGER,
        size_bytes INTEGER,
        is_primary INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_listing_images_listing
        ON sagha_listing_images(listing_id, is_primary DESC, sort_order ASC);

      CREATE TABLE IF NOT EXISTS sagha_shops (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        slug TEXT NOT NULL UNIQUE,
        description_ar TEXT,
        description_en TEXT,
        activity_type TEXT NOT NULL DEFAULT 'retail_jewelry',
        manager_name TEXT,
        logo_url TEXT,
        cover_url TEXT,
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        phone TEXT NOT NULL,
        whatsapp TEXT,
        business_hours_json TEXT,
        social_links_json TEXT,
        verification_status TEXT NOT NULL DEFAULT 'not_submitted' CHECK(verification_status IN ('not_submitted','pending','verified','rejected','suspended')),
        verification_rejection_reason TEXT,
        verified_at TEXT,
        shop_status TEXT NOT NULL DEFAULT 'active' CHECK(shop_status IN ('active','suspended','deleted')),
        is_featured INTEGER DEFAULT 0,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_public
        ON sagha_shops(shop_status, deleted_at, governorate_id, city_id, district_id, verification_status, is_featured DESC, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_owner
        ON sagha_shops(owner_user_id, deleted_at);

      CREATE TABLE IF NOT EXISTS sagha_shop_gallery (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id) ON DELETE CASCADE,
        image_url TEXT NOT NULL,
        caption TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_shop_gallery_shop
        ON sagha_shop_gallery(shop_id, sort_order ASC);

      CREATE TABLE IF NOT EXISTS sagha_shop_verifications (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id) ON DELETE CASCADE,
        submitted_by_user_id TEXT NOT NULL,
        documents_json TEXT NOT NULL,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','suspended')),
        reviewed_by TEXT,
        reviewed_at TEXT,
        rejection_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_shop_verif_shop
        ON sagha_shop_verifications(shop_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_store_plans (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT NOT NULL,
        monthly_price_egp REAL NOT NULL DEFAULT 99,
        annual_price_egp REAL NOT NULL DEFAULT 990,
        launch_discount_pct REAL DEFAULT 0,
        trial_days INTEGER DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'EGP',
        max_products INTEGER DEFAULT 200,
        max_images_per_product INTEGER DEFAULT 8,
        features_json TEXT,
        is_active INTEGER DEFAULT 1,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sagha_shop_subscriptions (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id),
        owner_user_id TEXT NOT NULL,
        plan_id TEXT NOT NULL REFERENCES sagha_store_plans(id),
        billing_period TEXT NOT NULL CHECK(billing_period IN ('monthly','annual','trial')),
        amount_egp REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'EGP',
        status TEXT NOT NULL CHECK(status IN ('trial','active','pending_payment','expired','cancelled','suspended')),
        starts_at TEXT,
        expires_at TEXT,
        payment_reference TEXT UNIQUE,
        gateway TEXT,
        activated_by TEXT,
        admin_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_shop_subs_active
        ON sagha_shop_subscriptions(shop_id, status, expires_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_shop_products (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        description_ar TEXT,
        description_en TEXT,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        brand_or_mint TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        pricing_mode TEXT NOT NULL DEFAULT 'merchant_fixed' CHECK(pricing_mode IN ('merchant_fixed','live_reference_assisted')),
        reference_gold_price_egp REAL,
        making_fee_egp REAL DEFAULT 0,
        additional_fees_egp REAL DEFAULT 0,
        final_price_egp REAL NOT NULL CHECK(final_price_egp > 0),
        stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK(stock_status IN ('in_stock','out_of_stock','made_to_order','hidden')),
        moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK(moderation_status IN ('pending_review','approved','rejected','suspended')),
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_products_public
        ON sagha_shop_products(shop_id, moderation_status, stock_status, deleted_at, category_id, karat, final_price_egp, created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_product_images (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL REFERENCES sagha_shop_products(id) ON DELETE CASCADE,
        image_url TEXT NOT NULL,
        is_primary INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_product_images_prod
        ON sagha_product_images(product_id, is_primary DESC, sort_order ASC);

      CREATE TABLE IF NOT EXISTS sagha_favorites (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        entity_type TEXT NOT NULL CHECK(entity_type IN ('listing','shop','store','product')),
        entity_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, entity_type, entity_id)
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_favorites_user
        ON sagha_favorites(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_reports (
        id TEXT PRIMARY KEY,
        reporter_user_id TEXT,
        entity_type TEXT NOT NULL CHECK(entity_type IN ('listing','shop','store','product','user')),
        entity_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        details TEXT,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','dismissed')),
        reviewed_by TEXT,
        resolution_note TEXT,
        reviewed_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_reports_status
        ON sagha_reports(status, created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_moderation_logs (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        action TEXT NOT NULL,
        moderator_id TEXT NOT NULL,
        moderator_email TEXT,
        moderator_role TEXT,
        reason TEXT,
        before_json TEXT,
        after_json TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_mod_logs_created
        ON sagha_moderation_logs(created_at DESC);

      CREATE TABLE IF NOT EXISTS sagha_analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        shop_id TEXT,
        event_type TEXT NOT NULL CHECK(event_type IN ('view','phone_click','whatsapp_click','share_click')),
        dedupe_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sagha_events_dedupe
        ON sagha_analytics_events(dedupe_hash, created_at);
    `,
    downSql: `
      DROP INDEX IF EXISTS idx_sagha_events_dedupe;
      DROP TABLE IF EXISTS sagha_analytics_events;

      DROP INDEX IF EXISTS idx_sagha_mod_logs_created;
      DROP TABLE IF EXISTS sagha_moderation_logs;

      DROP INDEX IF EXISTS idx_sagha_reports_status;
      DROP TABLE IF EXISTS sagha_reports;

      DROP INDEX IF EXISTS idx_sagha_favorites_user;
      DROP TABLE IF EXISTS sagha_favorites;

      DROP INDEX IF EXISTS idx_sagha_product_images_prod;
      DROP TABLE IF EXISTS sagha_product_images;

      DROP INDEX IF EXISTS idx_sagha_products_public;
      DROP TABLE IF EXISTS sagha_shop_products;

      DROP INDEX IF EXISTS idx_sagha_shop_subs_active;
      DROP TABLE IF EXISTS sagha_shop_subscriptions;

      DROP TABLE IF EXISTS sagha_store_plans;

      DROP INDEX IF EXISTS idx_sagha_shop_verif_shop;
      DROP TABLE IF EXISTS sagha_shop_verifications;

      DROP INDEX IF EXISTS idx_sagha_shop_gallery_shop;
      DROP TABLE IF EXISTS sagha_shop_gallery;

      DROP INDEX IF EXISTS idx_sagha_shops_owner;
      DROP INDEX IF EXISTS idx_sagha_shops_public;
      DROP TABLE IF EXISTS sagha_shops;

      DROP INDEX IF EXISTS idx_sagha_listing_images_listing;
      DROP TABLE IF EXISTS sagha_listing_images;

      DROP INDEX IF EXISTS idx_sagha_listings_user;
      DROP INDEX IF EXISTS idx_sagha_listings_public;
      DROP TABLE IF EXISTS sagha_used_listings;

      DROP TABLE IF EXISTS sagha_categories;

      DELETE FROM sagha_locations WHERE level = 'district';
      DELETE FROM sagha_locations WHERE level = 'city';
      DELETE FROM sagha_locations;
      DROP INDEX IF EXISTS idx_sagha_loc_parent;
      DROP TABLE IF EXISTS sagha_locations;

      DROP TABLE IF EXISTS sagha_settings;
    `,
  },
  {
    version: 2,
    name: '002_storefront_products_moderation_lifecycle',
    upSql: `
      -- 1. sagha_shops: add storefront columns & store_slug unique constraint
      DROP INDEX IF EXISTS idx_sagha_shops_owner;
      DROP INDEX IF EXISTS idx_sagha_shops_public;

      CREATE TABLE sagha_shops_v2 (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        slug TEXT NOT NULL UNIQUE,
        description_ar TEXT,
        description_en TEXT,
        activity_type TEXT NOT NULL DEFAULT 'retail_jewelry',
        manager_name TEXT,
        logo_url TEXT,
        cover_url TEXT,
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        phone TEXT NOT NULL,
        whatsapp TEXT,
        business_hours_json TEXT,
        social_links_json TEXT,
        verification_status TEXT NOT NULL DEFAULT 'not_submitted' CHECK(verification_status IN ('not_submitted','pending','verified','rejected','suspended')),
        verification_rejection_reason TEXT,
        verified_at TEXT,
        shop_status TEXT NOT NULL DEFAULT 'active' CHECK(shop_status IN ('active','suspended','deleted')),
        is_featured INTEGER DEFAULT 0,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        store_slug TEXT UNIQUE,
        store_name_ar TEXT,
        store_name_en TEXT,
        store_description_ar TEXT,
        store_description_en TEXT,
        store_banner_url TEXT,
        store_announcement TEXT,
        store_admin_suspended INTEGER DEFAULT 0,
        store_views_count INTEGER DEFAULT 0
      );

      INSERT INTO sagha_shops_v2 (
        id, owner_user_id, name_ar, name_en, slug,
        description_ar, description_en, activity_type, manager_name,
        logo_url, cover_url, governorate_id, city_id, district_id,
        address_detail, latitude, longitude, phone, whatsapp,
        business_hours_json, social_links_json,
        verification_status, verification_rejection_reason, verified_at,
        shop_status, is_featured, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at,
        store_slug, store_name_ar, store_name_en, store_description_ar, store_description_en,
        store_banner_url, store_announcement, store_admin_suspended, store_views_count
      )
      SELECT
        id, owner_user_id, name_ar, name_en, slug,
        description_ar, description_en, activity_type, manager_name,
        logo_url, cover_url, governorate_id, city_id, district_id,
        address_detail, latitude, longitude, phone, whatsapp,
        business_hours_json, social_links_json,
        verification_status, verification_rejection_reason, verified_at,
        shop_status, is_featured, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, 0, 0
      FROM sagha_shops;

      DROP TABLE sagha_shops;
      ALTER TABLE sagha_shops_v2 RENAME TO sagha_shops;

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_public
        ON sagha_shops(shop_status, deleted_at, governorate_id, city_id, district_id, verification_status, is_featured DESC, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_owner
        ON sagha_shops(owner_user_id, deleted_at);

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_store_slug
        ON sagha_shops(store_slug);

      -- 2. sagha_shop_products: add piece_type, gold_type, is_featured, sort_order & expand stock_status CHECK with 'sold'
      DROP INDEX IF EXISTS idx_sagha_products_public;

      CREATE TABLE sagha_shop_products_v2 (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        description_ar TEXT,
        description_en TEXT,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        brand_or_mint TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        pricing_mode TEXT NOT NULL DEFAULT 'merchant_fixed' CHECK(pricing_mode IN ('merchant_fixed','live_reference_assisted')),
        reference_gold_price_egp REAL,
        making_fee_egp REAL DEFAULT 0,
        additional_fees_egp REAL DEFAULT 0,
        final_price_egp REAL NOT NULL CHECK(final_price_egp > 0),
        stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK(stock_status IN ('in_stock','out_of_stock','made_to_order','sold','hidden')),
        moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK(moderation_status IN ('pending_review','approved','rejected','suspended')),
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        piece_type TEXT,
        gold_type TEXT DEFAULT 'yellow_gold',
        is_featured INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0
      );

      INSERT INTO sagha_shop_products_v2 (
        id, shop_id, slug, name_ar, name_en, description_ar, description_en,
        category_id, brand_or_mint, karat, weight_grams,
        pricing_mode, reference_gold_price_egp, making_fee_egp, additional_fees_egp, final_price_egp,
        stock_status, moderation_status, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at,
        piece_type, gold_type, is_featured, sort_order
      )
      SELECT
        id, shop_id, slug, name_ar, name_en, description_ar, description_en,
        category_id, brand_or_mint, karat, weight_grams,
        pricing_mode, reference_gold_price_egp, making_fee_egp, additional_fees_egp, final_price_egp,
        stock_status, moderation_status, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at,
        NULL, 'yellow_gold', 0, 0
      FROM sagha_shop_products;

      DROP TABLE sagha_shop_products;
      ALTER TABLE sagha_shop_products_v2 RENAME TO sagha_shop_products;

      CREATE INDEX IF NOT EXISTS idx_sagha_products_public
        ON sagha_shop_products(shop_id, moderation_status, stock_status, deleted_at, category_id, karat, final_price_egp, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_products_store_sort
        ON sagha_shop_products(shop_id, is_featured DESC, sort_order ASC, created_at DESC);

      -- 3. sagha_used_listings: add renewals_count, expiry_warned_at & expand status/moderation_status CHECK with 'changes_requested'
      DROP INDEX IF EXISTS idx_sagha_listings_user;
      DROP INDEX IF EXISTS idx_sagha_listings_public;

      CREATE TABLE sagha_used_listings_v2 (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        piece_type TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        asking_price_egp REAL NOT NULL CHECK(asking_price_egp > 0),
        making_fee_egp REAL DEFAULT 0,
        item_condition TEXT NOT NULL DEFAULT 'excellent',
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        contact_phone TEXT,
        contact_whatsapp TEXT,
        show_phone INTEGER DEFAULT 1,
        show_whatsapp INTEGER DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('draft','pending_review','changes_requested','approved','rejected','published','sold','expired','suspended')),
        moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('not_submitted','pending','changes_requested','approved','rejected','suspended')),
        rejection_reason TEXT,
        reviewed_by TEXT,
        reviewed_at TEXT,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        published_at TEXT,
        expires_at TEXT,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        renewals_count INTEGER DEFAULT 0,
        expiry_warned_at TEXT
      );

      INSERT INTO sagha_used_listings_v2 (
        id, slug, user_id, title, description, category_id, piece_type,
        karat, weight_grams, asking_price_egp, making_fee_egp, item_condition,
        governorate_id, city_id, district_id, address_detail, latitude, longitude,
        contact_phone, contact_whatsapp, show_phone, show_whatsapp,
        status, moderation_status, rejection_reason, reviewed_by, reviewed_at,
        views_count, phone_clicks_count, whatsapp_clicks_count,
        published_at, expires_at, deleted_at, created_at, updated_at,
        renewals_count, expiry_warned_at
      )
      SELECT
        id, slug, user_id, title, description, category_id, piece_type,
        karat, weight_grams, asking_price_egp, making_fee_egp, item_condition,
        governorate_id, city_id, district_id, address_detail, latitude, longitude,
        contact_phone, contact_whatsapp, show_phone, show_whatsapp,
        status, moderation_status, rejection_reason, reviewed_by, reviewed_at,
        views_count, phone_clicks_count, whatsapp_clicks_count,
        published_at, expires_at, deleted_at, created_at, updated_at,
        0, NULL
      FROM sagha_used_listings;

      DROP TABLE sagha_used_listings;
      ALTER TABLE sagha_used_listings_v2 RENAME TO sagha_used_listings;

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_public
        ON sagha_used_listings(status, deleted_at, governorate_id, city_id, district_id, karat, asking_price_egp, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_user
        ON sagha_used_listings(user_id, deleted_at, created_at DESC);

      -- 4. sagha_shop_subscriptions: add expiry_warned_at
      DROP INDEX IF EXISTS idx_sagha_shop_subs_active;

      CREATE TABLE sagha_shop_subscriptions_v2 (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id),
        owner_user_id TEXT NOT NULL,
        plan_id TEXT NOT NULL REFERENCES sagha_store_plans(id),
        billing_period TEXT NOT NULL CHECK(billing_period IN ('monthly','annual','trial')),
        amount_egp REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'EGP',
        status TEXT NOT NULL CHECK(status IN ('trial','active','pending_payment','expired','cancelled','suspended')),
        starts_at TEXT,
        expires_at TEXT,
        payment_reference TEXT UNIQUE,
        gateway TEXT,
        activated_by TEXT,
        admin_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        expiry_warned_at TEXT
      );

      INSERT INTO sagha_shop_subscriptions_v2 (
        id, shop_id, owner_user_id, plan_id, billing_period,
        amount_egp, currency, status, starts_at, expires_at,
        payment_reference, gateway, activated_by, admin_reason,
        created_at, updated_at, expiry_warned_at
      )
      SELECT
        id, shop_id, owner_user_id, plan_id, billing_period,
        amount_egp, currency, status, starts_at, expires_at,
        payment_reference, gateway, activated_by, admin_reason,
        created_at, updated_at, NULL
      FROM sagha_shop_subscriptions;

      DROP TABLE sagha_shop_subscriptions;
      ALTER TABLE sagha_shop_subscriptions_v2 RENAME TO sagha_shop_subscriptions;

      CREATE INDEX IF NOT EXISTS idx_sagha_shop_subs_active
        ON sagha_shop_subscriptions(shop_id, status, expires_at DESC);
    `,
    downSql: `
      -- 1. Restore sagha_shop_subscriptions to exact v1 schema
      DROP INDEX IF EXISTS idx_sagha_shop_subs_active;

      CREATE TABLE sagha_shop_subscriptions_v1 (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id),
        owner_user_id TEXT NOT NULL,
        plan_id TEXT NOT NULL REFERENCES sagha_store_plans(id),
        billing_period TEXT NOT NULL CHECK(billing_period IN ('monthly','annual','trial')),
        amount_egp REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'EGP',
        status TEXT NOT NULL CHECK(status IN ('trial','active','pending_payment','expired','cancelled','suspended')),
        starts_at TEXT,
        expires_at TEXT,
        payment_reference TEXT UNIQUE,
        gateway TEXT,
        activated_by TEXT,
        admin_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO sagha_shop_subscriptions_v1 (
        id, shop_id, owner_user_id, plan_id, billing_period,
        amount_egp, currency, status, starts_at, expires_at,
        payment_reference, gateway, activated_by, admin_reason,
        created_at, updated_at
      )
      SELECT
        id, shop_id, owner_user_id, plan_id, billing_period,
        amount_egp, currency, status, starts_at, expires_at,
        payment_reference, gateway, activated_by, admin_reason,
        created_at, updated_at
      FROM sagha_shop_subscriptions;

      DROP TABLE sagha_shop_subscriptions;
      ALTER TABLE sagha_shop_subscriptions_v1 RENAME TO sagha_shop_subscriptions;

      CREATE INDEX IF NOT EXISTS idx_sagha_shop_subs_active
        ON sagha_shop_subscriptions(shop_id, status, expires_at DESC);

      -- 2. Restore sagha_used_listings to exact v1 schema (mapping changes_requested -> pending_review / pending)
      DROP INDEX IF EXISTS idx_sagha_listings_user;
      DROP INDEX IF EXISTS idx_sagha_listings_public;

      CREATE TABLE sagha_used_listings_v1 (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        piece_type TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        asking_price_egp REAL NOT NULL CHECK(asking_price_egp > 0),
        making_fee_egp REAL DEFAULT 0,
        item_condition TEXT NOT NULL DEFAULT 'excellent',
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        contact_phone TEXT,
        contact_whatsapp TEXT,
        show_phone INTEGER DEFAULT 1,
        show_whatsapp INTEGER DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('draft','pending_review','approved','rejected','published','sold','expired','suspended')),
        moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('not_submitted','pending','approved','rejected','suspended')),
        rejection_reason TEXT,
        reviewed_by TEXT,
        reviewed_at TEXT,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        published_at TEXT,
        expires_at TEXT,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO sagha_used_listings_v1 (
        id, slug, user_id, title, description, category_id, piece_type,
        karat, weight_grams, asking_price_egp, making_fee_egp, item_condition,
        governorate_id, city_id, district_id, address_detail, latitude, longitude,
        contact_phone, contact_whatsapp, show_phone, show_whatsapp,
        status, moderation_status, rejection_reason, reviewed_by, reviewed_at,
        views_count, phone_clicks_count, whatsapp_clicks_count,
        published_at, expires_at, deleted_at, created_at, updated_at
      )
      SELECT
        id, slug, user_id, title, description, category_id, piece_type,
        karat, weight_grams, asking_price_egp, making_fee_egp, item_condition,
        governorate_id, city_id, district_id, address_detail, latitude, longitude,
        contact_phone, contact_whatsapp, show_phone, show_whatsapp,
        CASE WHEN status = 'changes_requested' THEN 'pending_review' ELSE status END,
        CASE WHEN moderation_status = 'changes_requested' THEN 'pending' ELSE moderation_status END,
        rejection_reason, reviewed_by, reviewed_at,
        views_count, phone_clicks_count, whatsapp_clicks_count,
        published_at, expires_at, deleted_at, created_at, updated_at
      FROM sagha_used_listings;

      DROP TABLE sagha_used_listings;
      ALTER TABLE sagha_used_listings_v1 RENAME TO sagha_used_listings;

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_public
        ON sagha_used_listings(status, deleted_at, governorate_id, city_id, district_id, karat, asking_price_egp, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_listings_user
        ON sagha_used_listings(user_id, deleted_at, created_at DESC);

      -- 3. Restore sagha_shop_products to exact v1 schema (mapping 'sold' -> 'out_of_stock')
      DROP INDEX IF EXISTS idx_sagha_products_store_sort;
      DROP INDEX IF EXISTS idx_sagha_products_public;

      CREATE TABLE sagha_shop_products_v1 (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL REFERENCES sagha_shops(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        description_ar TEXT,
        description_en TEXT,
        category_id TEXT NOT NULL REFERENCES sagha_categories(id),
        brand_or_mint TEXT,
        karat INTEGER NOT NULL CHECK(karat IN (24,22,21,18,14,12,9)),
        weight_grams REAL NOT NULL CHECK(weight_grams > 0),
        pricing_mode TEXT NOT NULL DEFAULT 'merchant_fixed' CHECK(pricing_mode IN ('merchant_fixed','live_reference_assisted')),
        reference_gold_price_egp REAL,
        making_fee_egp REAL DEFAULT 0,
        additional_fees_egp REAL DEFAULT 0,
        final_price_egp REAL NOT NULL CHECK(final_price_egp > 0),
        stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK(stock_status IN ('in_stock','out_of_stock','made_to_order','hidden')),
        moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK(moderation_status IN ('pending_review','approved','rejected','suspended')),
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO sagha_shop_products_v1 (
        id, shop_id, slug, name_ar, name_en, description_ar, description_en,
        category_id, brand_or_mint, karat, weight_grams,
        pricing_mode, reference_gold_price_egp, making_fee_egp, additional_fees_egp, final_price_egp,
        stock_status, moderation_status, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at
      )
      SELECT
        id, shop_id, slug, name_ar, name_en, description_ar, description_en,
        category_id, brand_or_mint, karat, weight_grams,
        pricing_mode, reference_gold_price_egp, making_fee_egp, additional_fees_egp, final_price_egp,
        CASE WHEN stock_status = 'sold' THEN 'out_of_stock' ELSE stock_status END,
        moderation_status, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at
      FROM sagha_shop_products;

      DROP TABLE sagha_shop_products;
      ALTER TABLE sagha_shop_products_v1 RENAME TO sagha_shop_products;

      CREATE INDEX IF NOT EXISTS idx_sagha_products_public
        ON sagha_shop_products(shop_id, moderation_status, stock_status, deleted_at, category_id, karat, final_price_egp, created_at DESC);

      -- 4. Restore sagha_shops to exact v1 schema
      DROP INDEX IF EXISTS idx_sagha_shops_store_slug;
      DROP INDEX IF EXISTS idx_sagha_shops_owner;
      DROP INDEX IF EXISTS idx_sagha_shops_public;

      CREATE TABLE sagha_shops_v1 (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        slug TEXT NOT NULL UNIQUE,
        description_ar TEXT,
        description_en TEXT,
        activity_type TEXT NOT NULL DEFAULT 'retail_jewelry',
        manager_name TEXT,
        logo_url TEXT,
        cover_url TEXT,
        governorate_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        city_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        district_id INTEGER NOT NULL REFERENCES sagha_locations(id),
        address_detail TEXT,
        latitude REAL,
        longitude REAL,
        phone TEXT NOT NULL,
        whatsapp TEXT,
        business_hours_json TEXT,
        social_links_json TEXT,
        verification_status TEXT NOT NULL DEFAULT 'not_submitted' CHECK(verification_status IN ('not_submitted','pending','verified','rejected','suspended')),
        verification_rejection_reason TEXT,
        verified_at TEXT,
        shop_status TEXT NOT NULL DEFAULT 'active' CHECK(shop_status IN ('active','suspended','deleted')),
        is_featured INTEGER DEFAULT 0,
        views_count INTEGER DEFAULT 0,
        phone_clicks_count INTEGER DEFAULT 0,
        whatsapp_clicks_count INTEGER DEFAULT 0,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO sagha_shops_v1 (
        id, owner_user_id, name_ar, name_en, slug,
        description_ar, description_en, activity_type, manager_name,
        logo_url, cover_url, governorate_id, city_id, district_id,
        address_detail, latitude, longitude, phone, whatsapp,
        business_hours_json, social_links_json,
        verification_status, verification_rejection_reason, verified_at,
        shop_status, is_featured, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at
      )
      SELECT
        id, owner_user_id, name_ar, name_en, slug,
        description_ar, description_en, activity_type, manager_name,
        logo_url, cover_url, governorate_id, city_id, district_id,
        address_detail, latitude, longitude, phone, whatsapp,
        business_hours_json, social_links_json,
        verification_status, verification_rejection_reason, verified_at,
        shop_status, is_featured, views_count, phone_clicks_count, whatsapp_clicks_count,
        deleted_at, created_at, updated_at
      FROM sagha_shops;

      DROP TABLE sagha_shops;
      ALTER TABLE sagha_shops_v1 RENAME TO sagha_shops;

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_public
        ON sagha_shops(shop_status, deleted_at, governorate_id, city_id, district_id, verification_status, is_featured DESC, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_sagha_shops_owner
        ON sagha_shops(owner_user_id, deleted_at);
    `,
  },
];

function computeChecksum(sql: string): string {
  return crypto.createHash('sha256').update(sql.trim(), 'utf8').digest('hex');
}

function ensureMigrationsTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sagha_schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

export function getSaghaMigrationStatus(db: DatabaseSync): {
  applied: AppliedSaghaMigration[];
  pending: Array<{ version: number; name: string }>;
  currentVersion: number;
} {
  ensureMigrationsTable(db);
  const rows = db
    .prepare('SELECT version, name, checksum, applied_at FROM sagha_schema_migrations ORDER BY version ASC')
    .all() as unknown as AppliedSaghaMigration[];
  const appliedSet = new Set(rows.map((r) => Number(r.version)));
  const pending = SAGHA_MIGRATIONS.filter((m) => !appliedSet.has(m.version)).map((m) => ({
    version: m.version,
    name: m.name,
  }));
  const currentVersion = rows.length > 0 ? Number(rows[rows.length - 1].version) : 0;
  return { applied: rows, pending, currentVersion };
}

export function applySaghaMigrations(db: DatabaseSync): {
  appliedVersions: number[];
  currentVersion: number;
} {
  ensureMigrationsTable(db);
  const existingRows = db
    .prepare('SELECT version, name, checksum FROM sagha_schema_migrations ORDER BY version ASC')
    .all() as unknown as Array<{ version: number; name: string; checksum: string }>;
  const appliedMap = new Map<number, { name: string; checksum: string }>();
  for (const row of existingRows) {
    appliedMap.set(Number(row.version), { name: row.name, checksum: row.checksum });
  }

  const appliedVersions: number[] = [];
  const sorted = [...SAGHA_MIGRATIONS].sort((a, b) => a.version - b.version);

  for (const mig of sorted) {
    const checksum = computeChecksum(mig.upSql);
    const prev = appliedMap.get(mig.version);
    if (prev) {
      continue;
    }

    const fkBefore = Number((db.prepare('PRAGMA foreign_keys;').get() as any)?.foreign_keys ?? 1) === 1;
    if (fkBefore) {
      db.exec('PRAGMA foreign_keys = OFF;');
    }

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(mig.upSql);
      const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
      if (fkViolations.length > 0) {
        throw new Error(
          `Foreign key integrity check failed during migration ${mig.version} (${mig.name}): ${JSON.stringify(fkViolations)}`
        );
      }
      db.prepare(
        'INSERT INTO sagha_schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)'
      ).run(mig.version, mig.name, checksum, new Date().toISOString());
      db.exec('COMMIT;');
      appliedVersions.push(mig.version);
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      if (fkBefore) {
        try {
          db.exec('PRAGMA foreign_keys = ON;');
        } catch {
          // ignore pragma restore error
        }
      }
    }
  }

  const status = getSaghaMigrationStatus(db);
  return { appliedVersions, currentVersion: status.currentVersion };
}

export function rollbackLastSaghaMigration(db: DatabaseSync): {
  rolledBackVersion: number | null;
  rolledBackName: string | null;
  currentVersion: number;
} {
  ensureMigrationsTable(db);
  const lastRow = db
    .prepare('SELECT version, name FROM sagha_schema_migrations ORDER BY version DESC LIMIT 1')
    .get() as { version: number; name: string } | undefined;

  if (!lastRow) {
    return { rolledBackVersion: null, rolledBackName: null, currentVersion: 0 };
  }

  const mig = SAGHA_MIGRATIONS.find((m) => m.version === Number(lastRow.version));
  if (!mig) {
    throw new Error(`Migration definition for version ${lastRow.version} (${lastRow.name}) not found.`);
  }

  const fkBefore = Number((db.prepare('PRAGMA foreign_keys;').get() as any)?.foreign_keys ?? 1) === 1;
  if (fkBefore) {
    db.exec('PRAGMA foreign_keys = OFF;');
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(mig.downSql);
    const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
    if (fkViolations.length > 0) {
      throw new Error(
        `Foreign key integrity check failed during rollback of migration ${mig.version} (${mig.name}): ${JSON.stringify(fkViolations)}`
      );
    }
    db.prepare('DELETE FROM sagha_schema_migrations WHERE version = ?').run(mig.version);
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    if (fkBefore) {
      try {
        db.exec('PRAGMA foreign_keys = ON;');
      } catch {
        // ignore pragma restore error
      }
    }
  }

  const status = getSaghaMigrationStatus(db);
  return {
    rolledBackVersion: mig.version,
    rolledBackName: mig.name,
    currentVersion: status.currentVersion,
  };
}
