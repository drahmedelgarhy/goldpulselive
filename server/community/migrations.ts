import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';

export interface CommunityMigrationDefinition {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
}

export interface AppliedCommunityMigration {
  version: number;
  name: string;
  checksum: string;
  applied_at: string;
}

export const COMMUNITY_MIGRATIONS: CommunityMigrationDefinition[] = [
  {
    version: 1,
    name: '001_initial_community_schema',
    upSql: `
      -- 1. Public Community Profiles (Strictly non-sensitive public projection synced from auth users)
      CREATE TABLE IF NOT EXISTS community_profiles (
        user_id TEXT PRIMARY KEY,
        username_slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
        display_name TEXT NOT NULL,
        avatar_url TEXT,
        cover_url TEXT,
        country TEXT,
        city TEXT,
        bio TEXT,
        role_badge TEXT,
        is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public IN (0, 1)),
        is_suspended INTEGER NOT NULL DEFAULT 0 CHECK(is_suspended IN (0, 1)),
        friends_count INTEGER NOT NULL DEFAULT 0 CHECK(friends_count >= 0),
        followers_count INTEGER NOT NULL DEFAULT 0 CHECK(followers_count >= 0),
        following_count INTEGER NOT NULL DEFAULT 0 CHECK(following_count >= 0),
        posts_count INTEGER NOT NULL DEFAULT 0 CHECK(posts_count >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_community_profiles_public_lookup
        ON community_profiles(is_public, is_suspended, deleted_at, updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_community_profiles_display_name
        ON community_profiles(display_name COLLATE NOCASE);

      -- 2A. Independent System #1: Mutual Friendship Requests
      CREATE TABLE IF NOT EXISTS community_friend_requests (
        id TEXT PRIMARY KEY,
        sender_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        receiver_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        pair_key TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected', 'cancelled')),
        created_at TEXT NOT NULL,
        responded_at TEXT,
        CHECK(sender_id <> receiver_id)
      );

      -- Guarantee at most ONE pending request between any pair (A, B) in either direction
      CREATE UNIQUE INDEX IF NOT EXISTS idx_community_friend_req_pending_pair
        ON community_friend_requests(pair_key)
        WHERE status = 'pending';

      CREATE INDEX IF NOT EXISTS idx_community_friend_req_receiver
        ON community_friend_requests(receiver_id, status, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_community_friend_req_sender
        ON community_friend_requests(sender_id, status, created_at DESC);

      -- 2B. Independent System #1: Confirmed Mutual Friendships (canonical user_a_id < user_b_id)
      CREATE TABLE IF NOT EXISTS community_friendships (
        user_a_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        user_b_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        CHECK(user_a_id < user_b_id),
        PRIMARY KEY (user_a_id, user_b_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_friendships_a
        ON community_friendships(user_a_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_community_friendships_b
        ON community_friendships(user_b_id, created_at DESC);

      -- 3. Independent System #2: One-Way Following (completely decoupled from friendships)
      CREATE TABLE IF NOT EXISTS community_follows (
        follower_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        following_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        CHECK(follower_id <> following_id),
        PRIMARY KEY (follower_id, following_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_follows_following
        ON community_follows(following_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_community_follows_follower
        ON community_follows(follower_id, created_at DESC);

      -- 4. Community Posts (Text + Images ONLY — Zero video/reels/stories)
      CREATE TABLE IF NOT EXISTS community_posts (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
        author_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public', 'friends', 'only_me')),
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'hidden', 'deleted')),
        likes_count INTEGER NOT NULL DEFAULT 0 CHECK(likes_count >= 0),
        comments_count INTEGER NOT NULL DEFAULT 0 CHECK(comments_count >= 0),
        shares_count INTEGER NOT NULL DEFAULT 0 CHECK(shares_count >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_community_posts_public_feed
        ON community_posts(status, visibility, created_at DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_community_posts_author_feed
        ON community_posts(author_id, status, created_at DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_community_posts_sitemap
        ON community_posts(status, visibility, updated_at DESC)
        WHERE status = 'active' AND visibility = 'public' AND deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_community_posts_author_hash
        ON community_posts(author_id, content_hash, created_at DESC);

      -- 5. Post Images (Strictly static image MIME types only; videos rejected at DB level)
      CREATE TABLE IF NOT EXISTS community_post_images (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
        alt_text TEXT,
        width INTEGER CHECK(width IS NULL OR width > 0),
        height INTEGER CHECK(height IS NULL OR height > 0),
        size_bytes INTEGER CHECK(size_bytes IS NULL OR size_bytes > 0),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_community_post_images_post
        ON community_post_images(post_id, sort_order ASC);

      -- 6. Post Likes (Composite PK prevents duplicate likes and counter inflation)
      CREATE TABLE IF NOT EXISTS community_post_likes (
        post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (post_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_post_likes_user
        ON community_post_likes(user_id, created_at DESC);

      -- 7. Comments & Threaded Replies (2-level Facebook-style threading)
      CREATE TABLE IF NOT EXISTS community_comments (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
        author_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        parent_comment_id TEXT REFERENCES community_comments(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'hidden', 'deleted')),
        likes_count INTEGER NOT NULL DEFAULT 0 CHECK(likes_count >= 0),
        replies_count INTEGER NOT NULL DEFAULT 0 CHECK(replies_count >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_community_comments_post_thread
        ON community_comments(post_id, parent_comment_id, status, created_at ASC);

      CREATE INDEX IF NOT EXISTS idx_community_comments_author
        ON community_comments(author_id, status, created_at DESC);

      -- 8. Comment Likes (Composite PK prevents duplicate likes)
      CREATE TABLE IF NOT EXISTS community_comment_likes (
        comment_id TEXT NOT NULL REFERENCES community_comments(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (comment_id, user_id)
      );

      -- 9. Abuse / Spam Reports (Unique per reporter+target prevents flooding)
      CREATE TABLE IF NOT EXISTS community_reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        target_type TEXT NOT NULL CHECK(target_type IN ('post', 'comment', 'profile')),
        target_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'reviewed', 'dismissed')),
        created_at TEXT NOT NULL,
        UNIQUE(reporter_id, target_type, target_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_reports_status
        ON community_reports(status, created_at DESC);
    `,
    downSql: `
      DROP TABLE IF EXISTS community_reports;
      DROP TABLE IF EXISTS community_comment_likes;
      DROP TABLE IF EXISTS community_comments;
      DROP TABLE IF EXISTS community_post_likes;
      DROP TABLE IF EXISTS community_post_images;
      DROP TABLE IF EXISTS community_posts;
      DROP TABLE IF EXISTS community_follows;
      DROP TABLE IF EXISTS community_friendships;
      DROP TABLE IF EXISTS community_friend_requests;
      DROP TABLE IF EXISTS community_profiles;
    `,
  },
  {
    version: 2,
    name: '002_community_shares_thumbnails_and_moderation',
    upSql: `
      -- Deduplicated share tracking preventing share-count manipulation
      CREATE TABLE IF NOT EXISTS community_post_shares (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
        actor_key TEXT NOT NULL,
        channel TEXT NOT NULL DEFAULT 'link' CHECK(channel IN ('link', 'native', 'whatsapp', 'x', 'telegram', 'copy')),
        created_at TEXT NOT NULL,
        UNIQUE(post_id, actor_key)
      );

      CREATE INDEX IF NOT EXISTS idx_community_post_shares_post
        ON community_post_shares(post_id, created_at DESC);

      -- Optimized thumbnail URL for fast feed cards
      ALTER TABLE community_post_images ADD COLUMN thumb_url TEXT;

      -- Safe extracted hashtags metadata for posts
      ALTER TABLE community_posts ADD COLUMN hashtags_json TEXT;

      -- Keyset pagination index for authenticated multi-visibility feed queries
      CREATE INDEX IF NOT EXISTS idx_community_posts_active_created
        ON community_posts(status, created_at DESC, id DESC)
        WHERE status = 'active' AND deleted_at IS NULL;

      -- Immutable Admin/Moderator audit log
      CREATE TABLE IF NOT EXISTS community_moderation_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL CHECK(target_type IN ('post', 'comment', 'profile', 'report')),
        target_id TEXT NOT NULL,
        reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_community_mod_logs_created
        ON community_moderation_logs(created_at DESC);
    `,
    downSql: `
      DROP TABLE IF EXISTS community_moderation_logs;
      DROP INDEX IF EXISTS idx_community_posts_active_created;
      DROP TABLE IF EXISTS community_post_shares;
    `,
  },
  {
    version: 3,
    name: '003_threads_reactions_polls_bookmarks_verified',
    upSql: `
      -- 1. Dual-source verification support: Admin Panel manual grant/revoke
      ALTER TABLE community_profiles ADD COLUMN is_verified_admin INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE community_profiles ADD COLUMN verified_at TEXT;
      ALTER TABLE community_profiles ADD COLUMN verified_by TEXT;

      UPDATE community_profiles
      SET is_verified_admin = 1,
          verified_at = COALESCE(updated_at, created_at)
      WHERE role_badge IN ('Super Admin', 'Admin');

      CREATE INDEX IF NOT EXISTS idx_community_profiles_verified
        ON community_profiles(is_verified_admin, is_public, is_suspended);

      -- 2. Universal 5-Reactions upgrade on existing post likes (zero data loss: existing likes stay 'like')
      ALTER TABLE community_post_likes ADD COLUMN reaction_type TEXT NOT NULL DEFAULT 'like';

      CREATE INDEX IF NOT EXISTS idx_community_post_likes_reaction
        ON community_post_likes(post_id, reaction_type);

      -- 3. Post Bookmarks (Saved Posts)
      CREATE TABLE IF NOT EXISTS community_post_bookmarks (
        user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, post_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_post_bookmarks_user
        ON community_post_bookmarks(user_id, created_at DESC);

      -- 4. Interactive Text-Only Polls (1 vote per user enforced by PK)
      CREATE TABLE IF NOT EXISTS community_post_polls (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL UNIQUE REFERENCES community_posts(id) ON DELETE CASCADE,
        expires_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS community_poll_options (
        id TEXT PRIMARY KEY,
        poll_id TEXT NOT NULL REFERENCES community_post_polls(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        votes_count INTEGER NOT NULL DEFAULT 0 CHECK(votes_count >= 0),
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_community_poll_options_poll
        ON community_poll_options(poll_id, sort_order ASC);

      CREATE TABLE IF NOT EXISTS community_poll_votes (
        poll_id TEXT NOT NULL REFERENCES community_post_polls(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        option_id TEXT NOT NULL REFERENCES community_poll_options(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (poll_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_poll_votes_option
        ON community_poll_votes(option_id);
    `,
    downSql: `
      DROP TABLE IF EXISTS community_poll_votes;
      DROP TABLE IF EXISTS community_poll_options;
      DROP TABLE IF EXISTS community_post_polls;
      DROP TABLE IF EXISTS community_post_bookmarks;
      DROP INDEX IF EXISTS idx_community_post_likes_reaction;
      DROP INDEX IF EXISTS idx_community_profiles_verified;
    `,
  },
  {
    version: 4,
    name: '004_direct_messages_blocks_and_dm_reports',
    upSql: `
      -- 1. Per-user Direct Message privacy policy ('requests' | 'friends_only' | 'none')
      ALTER TABLE community_profiles ADD COLUMN dm_policy TEXT NOT NULL DEFAULT 'requests';

      -- 2. User-to-User Blocking (strictly independent of Friends & Following, enforced in DMs & requests)
      CREATE TABLE IF NOT EXISTS community_user_blocks (
        blocker_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        blocked_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (blocker_id, blocked_id),
        CHECK (blocker_id <> blocked_id)
      );

      CREATE INDEX IF NOT EXISTS idx_community_user_blocks_blocked
        ON community_user_blocks(blocked_id, blocker_id);

      -- 3. 1-to-1 Direct Message Conversations (strict canonical pair_key uniqueness prevents race duplicates)
      CREATE TABLE IF NOT EXISTS dm_conversations (
        id TEXT PRIMARY KEY,
        pair_key TEXT NOT NULL UNIQUE,
        user_a_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        user_b_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        last_message_id TEXT,
        last_message_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (user_a_id < user_b_id)
      );

      CREATE INDEX IF NOT EXISTS idx_dm_conversations_user_a
        ON dm_conversations(user_a_id, updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_dm_conversations_user_b
        ON dm_conversations(user_b_id, updated_at DESC);

      -- 4. Per-participant Inbox / Message Request state, Mute, Read receipts & Unread badge counter
      CREATE TABLE IF NOT EXISTS dm_participants (
        conversation_id TEXT NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        state TEXT NOT NULL DEFAULT 'accepted' CHECK (state IN ('accepted', 'request_pending', 'declined')),
        is_muted INTEGER NOT NULL DEFAULT 0 CHECK (is_muted IN (0, 1)),
        is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
        last_read_message_id TEXT,
        last_read_at TEXT,
        cleared_before_at TEXT,
        unread_count INTEGER NOT NULL DEFAULT 0 CHECK (unread_count >= 0),
        updated_at TEXT NOT NULL,
        PRIMARY KEY (conversation_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_dm_participants_user_box
        ON dm_participants(user_id, state, is_archived, updated_at DESC);

      -- 5. Private Static Image Uploads strictly scoped to DM participants (stored outside public uploads)
      CREATE TABLE IF NOT EXISTS dm_media_uploads (
        id TEXT PRIMARY KEY,
        uploader_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        conversation_id TEXT REFERENCES dm_conversations(id) ON DELETE CASCADE,
        filename TEXT NOT NULL UNIQUE,
        mime_type TEXT NOT NULL CHECK (mime_type = 'image/webp'),
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        size_bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dm_media_uploads_uploader
        ON dm_media_uploads(uploader_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_dm_media_uploads_conv
        ON dm_media_uploads(conversation_id);

      -- 6. Encrypted Direct Messages (AES-256-GCM body_encrypted + optional static image attachment)
      CREATE TABLE IF NOT EXISTS dm_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE,
        sender_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        body_encrypted TEXT,
        media_id TEXT,
        media_filename TEXT,
        media_mime TEXT CHECK (media_mime IS NULL OR media_mime = 'image/webp'),
        media_width INTEGER,
        media_height INTEGER,
        media_size_bytes INTEGER,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
        created_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_dm_messages_conv_created
        ON dm_messages(conversation_id, created_at DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_dm_messages_media
        ON dm_messages(media_id);

      -- 7. Dedicated Direct Message Abuse Reports (integrated with Community Admin moderation)
      CREATE TABLE IF NOT EXISTS community_dm_reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        conversation_id TEXT NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE,
        message_id TEXT REFERENCES dm_messages(id) ON DELETE SET NULL,
        reported_user_id TEXT NOT NULL REFERENCES community_profiles(user_id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_community_dm_reports_status
        ON community_dm_reports(status, created_at DESC);
    `,
    downSql: `
      DROP TABLE IF EXISTS community_dm_reports;
      DROP TABLE IF EXISTS dm_messages;
      DROP TABLE IF EXISTS dm_media_uploads;
      DROP TABLE IF EXISTS dm_participants;
      DROP TABLE IF EXISTS dm_conversations;
      DROP TABLE IF EXISTS community_user_blocks;
    `,
  },
];

function computeChecksum(sql: string): string {
  return crypto.createHash('sha256').update(sql.trim()).digest('hex');
}

function ensureMigrationsTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS community_schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

export function getCommunityMigrationStatus(db: DatabaseSync): {
  currentVersion: number;
  latestVersion: number;
  applied: AppliedCommunityMigration[];
  pending: Array<{ version: number; name: string }>;
} {
  ensureMigrationsTable(db);
  const applied = db
    .prepare('SELECT version, name, checksum, applied_at FROM community_schema_migrations ORDER BY version ASC')
    .all() as unknown as AppliedCommunityMigration[];

  const appliedSet = new Set(applied.map((m) => Number(m.version)));
  const pending = COMMUNITY_MIGRATIONS.filter((m) => !appliedSet.has(m.version)).map((m) => ({
    version: m.version,
    name: m.name,
  }));

  const currentVersion = applied.length > 0 ? Number(applied[applied.length - 1].version) : 0;
  const latestVersion =
    COMMUNITY_MIGRATIONS.length > 0 ? COMMUNITY_MIGRATIONS[COMMUNITY_MIGRATIONS.length - 1].version : 0;

  return { currentVersion, latestVersion, applied, pending };
}

export function applyCommunityMigrations(db: DatabaseSync): {
  appliedNow: number[];
  currentVersion: number;
} {
  ensureMigrationsTable(db);
  const existingRows = db
    .prepare('SELECT version, checksum FROM community_schema_migrations')
    .all() as Array<{ version: number; checksum: string }>;
  const existingMap = new Map<number, string>(existingRows.map((r) => [Number(r.version), String(r.checksum)]));

  const appliedNow: number[] = [];

  for (const mig of COMMUNITY_MIGRATIONS) {
    const checksum = computeChecksum(mig.upSql);
    if (existingMap.has(mig.version)) {
      continue;
    }

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(mig.upSql);
      db.prepare(
        'INSERT INTO community_schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)'
      ).run(mig.version, mig.name, checksum, new Date().toISOString());
      db.exec('COMMIT;');
      appliedNow.push(mig.version);
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback failure
      }
      throw err;
    }
  }

  const status = getCommunityMigrationStatus(db);
  return { appliedNow, currentVersion: status.currentVersion };
}

export function rollbackLastCommunityMigration(db: DatabaseSync): {
  rolledBackVersion: number | null;
  currentVersion: number;
} {
  const status = getCommunityMigrationStatus(db);
  if (status.currentVersion <= 0) {
    return { rolledBackVersion: null, currentVersion: 0 };
  }
  const target = COMMUNITY_MIGRATIONS.find((m) => m.version === status.currentVersion);
  if (!target) {
    throw new Error(`Community migration v${status.currentVersion} not found for rollback.`);
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(target.downSql);
    db.prepare('DELETE FROM community_schema_migrations WHERE version = ?').run(target.version);
    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }

  const nextStatus = getCommunityMigrationStatus(db);
  return { rolledBackVersion: target.version, currentVersion: nextStatus.currentVersion };
}
