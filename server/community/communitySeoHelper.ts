import { getCommunityDb } from './db';

interface Make200Fn<T> {
  (opts: {
    title: string;
    description: string;
    canonicalOverride?: string;
    robots?: string;
    ogType?: 'website' | 'article';
    ogImage?: string;
    publishedTime?: string;
    modifiedTime?: string;
    hreflangsOverride?: Array<{ lang: string; href: string }>;
    schemas?: Record<string, any>[];
    h1Summary?: string;
  }): T;
}

const PRIVATE_COMMUNITY_SEGMENTS = new Set([
  'requests',
  'messages',
  'dm',
  'settings',
  'edit-profile',
  'friends',
  'followers',
  'following',
  'mine',
  'notifications',
  'moderation',
]);

function escHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildExcerpt(raw: string, maxLen = 155): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(20, maxLen - 1)).trimEnd()}…`;
}

function buildCrumbSchema(baseUrl: string, crumbs: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: c.path.startsWith('http') ? c.path : `${baseUrl}${c.path}`,
    })),
  };
}

function toAbsoluteImageUrl(baseUrl: string, rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${baseUrl}${trimmed}`;
  return undefined;
}

export function resolveCommunityRouteSeo<T>(params: {
  cleanPath: string;
  lang: string;
  baseUrl: string;
  make200: Make200Fn<T>;
  make404: () => T;
}): T {
  const { cleanPath, lang, baseUrl, make200, make404 } = params;
  const isEn = lang === 'en';
  const langPrefix = isEn ? '/en' : '';
  const homePath = isEn ? '/en' : '/';
  const hubPath = `${langPrefix}/community`;

  // 1. Community Hub (/community or /en/community)
  if (cleanPath === '/community') {
    const title = isEn
      ? 'GoldPulse Live Community — Gold Investors, Market Discussions & Insights | نبض الذهب مباشر'
      : 'مجتمع نبض الذهب مباشر — نقاشات أسعار الذهب وتحليلات المتداولين والمستثمرين';
    const description = isEn
      ? 'Join GoldPulse Live Community to share gold market analyses, follow traders and bullion investors, and discuss live 24K/21K/18K gold trends.'
      : 'انضم إلى مجتمع نبض الذهب مباشر لمتابعة آراء وتحليلات المستثمرين والمتداولين حول أسعار الذهب والفضة والسبائك يوميًا.';
    return make200({
      title,
      description,
      canonicalOverride: `${baseUrl}${hubPath}`,
      hreflangsOverride: [
        { lang: 'ar', href: `${baseUrl}/community` },
        { lang: 'en', href: `${baseUrl}/en/community` },
        { lang: 'x-default', href: `${baseUrl}/community` },
      ],
      h1Summary: isEn ? 'GoldPulse Live Community' : 'مجتمع نبض الذهب مباشر',
      schemas: [
        buildCrumbSchema(baseUrl, [
          { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
          { name: isEn ? 'Community' : 'مجتمع نبض الذهب مباشر', path: hubPath },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: title,
          description,
          url: `${baseUrl}${hubPath}`,
          inLanguage: lang,
        },
      ],
    });
  }

  const subPath = cleanPath.slice('/community/'.length).replace(/\/+$/, '');
  const segments = subPath
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });

  if (segments.length === 0) return make404();
  const first = segments[0].toLowerCase();

  // 2. Private workspace / requests / direct messages routes -> 200 with strict noindex, nofollow
  if (PRIVATE_COMMUNITY_SEGMENTS.has(first)) {
    const isDm = first === 'messages' || first === 'dm';
    return make200({
      title: isDm
        ? isEn
          ? 'Direct Messages | GoldPulse Live Community'
          : 'الرسائل الخاصة | مجتمع نبض الذهب مباشر'
        : isEn
          ? 'Community Requests & Settings | نبض الذهب مباشر'
          : 'إدارة الصداقات والمتابعات | مجتمع نبض الذهب مباشر',
      description: isDm
        ? isEn
          ? 'Private encrypted direct messages on GoldPulse Live Community.'
          : 'الرسائل الخاصة والمحادثات الفورية داخل مجتمع نبض الذهب مباشر.'
        : isEn
          ? 'Manage your friend requests, followers, and profile privacy on GoldPulse Live Community.'
          : 'إدارة طلبات الصداقة والمتابعات وإعدادات حسابك داخل مجتمع نبض الذهب مباشر.',
      robots: 'noindex, nofollow',
      hreflangsOverride: [],
    });
  }

  // 3. Individual Public Post (/community/post/:slug)
  if (first === 'post' && segments.length === 2) {
    const slug = segments[1].trim();
    if (!slug) return make404();
    try {
      const db = getCommunityDb();
      const post = db
        .prepare(`
          SELECT
            p.id, p.slug, p.content, p.likes_count, p.comments_count, p.shares_count,
            p.created_at, p.updated_at,
            pr.username_slug AS author_username,
            pr.display_name AS author_name,
            pr.avatar_url AS author_avatar
          FROM community_posts p
          JOIN community_profiles pr ON pr.user_id = p.author_id
          WHERE p.slug = ? COLLATE NOCASE
            AND p.status = 'active'
            AND p.visibility = 'public'
            AND p.deleted_at IS NULL
            AND pr.is_public = 1
            AND pr.is_suspended = 0
            AND pr.deleted_at IS NULL
          LIMIT 1
        `)
        .get(slug) as any;

      if (!post) return make404();

      const imgs = db
        .prepare('SELECT url, alt_text FROM community_post_images WHERE post_id = ? ORDER BY sort_order ASC LIMIT 4')
        .all(post.id) as Array<{ url: string; alt_text: string | null }>;

      const canonicalPath = `/community/post/${encodeURIComponent(post.slug)}`;
      const canonicalUrl = `${baseUrl}${canonicalPath}`;
      const authorUrl = `${baseUrl}/community/u/${encodeURIComponent(post.author_username)}`;
      const headline = buildExcerpt(post.content || (isEn ? `Photo post by ${post.author_name}` : `منشور بالصور من ${post.author_name}`), 68);
      const title = isEn
        ? `${headline} — ${post.author_name} | GoldPulse Live Community`
        : `${headline} — ${post.author_name} | مجتمع نبض الذهب مباشر`;
      const description = buildExcerpt(
        post.content || (isEn ? `Community post shared by ${post.author_name} on GoldPulse Live.` : `منشور عام شاركه ${post.author_name} في مجتمع نبض الذهب مباشر.`),
        158
      );
      const ogImage = toAbsoluteImageUrl(baseUrl, imgs[0]?.url);

      const interactionStatistic: Record<string, any>[] = [];
      if (Number(post.likes_count || 0) > 0) {
        interactionStatistic.push({
          '@type': 'InteractionCounter',
          interactionType: 'https://schema.org/LikeAction',
          userInteractionCount: Number(post.likes_count),
        });
      }
      if (Number(post.comments_count || 0) > 0) {
        interactionStatistic.push({
          '@type': 'InteractionCounter',
          interactionType: 'https://schema.org/CommentAction',
          userInteractionCount: Number(post.comments_count),
        });
      }
      if (Number(post.shares_count || 0) > 0) {
        interactionStatistic.push({
          '@type': 'InteractionCounter',
          interactionType: 'https://schema.org/ShareAction',
          userInteractionCount: Number(post.shares_count),
        });
      }

      const postingSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'SocialMediaPosting',
        mainEntityOfPage: canonicalUrl,
        url: canonicalUrl,
        headline,
        articleBody: post.content || headline,
        datePublished: post.created_at,
        dateModified: post.updated_at || post.created_at,
        author: {
          '@type': 'Person',
          name: post.author_name,
          url: authorUrl,
        },
        publisher: {
          '@type': 'Organization',
          name: 'GoldPulse Live',
          url: baseUrl,
        },
      };
      if (imgs.length > 0) {
        postingSchema.image = imgs
          .map((i) => toAbsoluteImageUrl(baseUrl, i.url))
          .filter(Boolean);
      }
      if (interactionStatistic.length > 0) {
        postingSchema.interactionStatistic = interactionStatistic;
      }

      return make200({
        title,
        description,
        canonicalOverride: canonicalUrl,
        ogType: 'article',
        ...(ogImage ? { ogImage } : {}),
        publishedTime: post.created_at,
        modifiedTime: post.updated_at || post.created_at,
        hreflangsOverride: [
          { lang: 'ar', href: canonicalUrl },
          { lang: 'x-default', href: canonicalUrl },
        ],
        h1Summary: headline,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Community' : 'مجتمع نبض الذهب مباشر', path: '/community' },
            { name: post.author_name, path: `/community/u/${encodeURIComponent(post.author_username)}` },
            { name: headline, path: canonicalPath },
          ]),
          postingSchema,
        ],
      });
    } catch {
      return make404();
    }
  }

  // 4. Individual Public Profile (/community/u/:username)
  if (first === 'u' && segments.length === 2) {
    const username = segments[1].trim();
    if (!username) return make404();
    try {
      const db = getCommunityDb();
      const profile = db
        .prepare(`
          SELECT
            user_id, username_slug, display_name, avatar_url, country, city, bio,
            followers_count, following_count, friends_count, posts_count, created_at, updated_at
          FROM community_profiles
          WHERE username_slug = ? COLLATE NOCASE
            AND is_public = 1
            AND is_suspended = 0
            AND deleted_at IS NULL
          LIMIT 1
        `)
        .get(username) as any;

      if (!profile) return make404();

      const canonicalPath = `/community/u/${encodeURIComponent(profile.username_slug)}`;
      const canonicalUrl = `${baseUrl}${canonicalPath}`;
      const title = isEn
        ? `${profile.display_name} (@${profile.username_slug}) | GoldPulse Live Community`
        : `${profile.display_name} (@${profile.username_slug}) | مجتمع نبض الذهب مباشر`;
      const locationText = [profile.city, profile.country].filter(Boolean).join('، ');
      const description = buildExcerpt(
        profile.bio ||
          (isEn
            ? `Public profile of ${profile.display_name}${locationText ? ` (${locationText})` : ''} on GoldPulse Live Community.`
            : `الملف الشخصي العام للعضو ${profile.display_name}${locationText ? ` من ${locationText}` : ''} في مجتمع نبض الذهب مباشر.`),
        158
      );
      const avatarAbs = toAbsoluteImageUrl(baseUrl, profile.avatar_url);

      const personEntity: Record<string, any> = {
        '@type': 'Person',
        name: profile.display_name,
        alternateName: `@${profile.username_slug}`,
        url: canonicalUrl,
      };
      if (profile.bio) personEntity.description = profile.bio;
      if (avatarAbs) personEntity.image = avatarAbs;
      if (locationText) {
        personEntity.homeLocation = { '@type': 'Place', name: locationText };
      }
      if (Number(profile.followers_count || 0) > 0) {
        personEntity.interactionStatistic = [
          {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/FollowAction',
            userInteractionCount: Number(profile.followers_count),
          },
        ];
      }

      return make200({
        title,
        description,
        canonicalOverride: canonicalUrl,
        ogType: 'website',
        ...(avatarAbs ? { ogImage: avatarAbs } : {}),
        modifiedTime: profile.updated_at || profile.created_at,
        hreflangsOverride: [
          { lang: 'ar', href: canonicalUrl },
          { lang: 'x-default', href: canonicalUrl },
        ],
        h1Summary: profile.display_name,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Community' : 'مجتمع نبض الذهب مباشر', path: '/community' },
            { name: profile.display_name, path: canonicalPath },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'ProfilePage',
            url: canonicalUrl,
            dateCreated: profile.created_at,
            dateModified: profile.updated_at || profile.created_at,
            mainEntity: personEntity,
          },
        ],
      });
    } catch {
      return make404();
    }
  }

  return make404();
}

/**
 * Generates Pre-JS Semantic HTML for Googlebot and instant first-paint on public
 * /community, /community/post/:slug, and /community/u/:username routes.
 * Strictly excludes private/friends/only_me/deleted content and all private user PII.
 */
export function renderCommunitySemanticHtml(params: {
  cleanPath: string;
  lang: string;
  h1Summary: string;
  description: string;
}): string | null {
  const { cleanPath, lang, h1Summary, description } = params;
  const isEn = lang === 'en';
  if (cleanPath !== '/community' && !cleanPath.startsWith('/community/')) {
    return null;
  }

  try {
    const db = getCommunityDb();

    // 1. Public Community Hub
    if (cleanPath === '/community') {
      const posts = db
        .prepare(`
          SELECT p.slug, p.content, p.created_at, p.likes_count, p.comments_count,
                 pr.username_slug, pr.display_name
          FROM community_posts p
          JOIN community_profiles pr ON pr.user_id = p.author_id
          WHERE p.status = 'active' AND p.visibility = 'public' AND p.deleted_at IS NULL
            AND pr.is_public = 1 AND pr.is_suspended = 0 AND pr.deleted_at IS NULL
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT 15
        `)
        .all() as Array<any>;

      return `
        <section>
          <h1>${escHtml(h1Summary)}</h1>
          <p>${escHtml(description)}</p>
          ${
            posts.length > 0
              ? `<div>${posts
                  .map(
                    (p) => `
                  <article>
                    <h2><a href="/community/post/${escHtml(encodeURIComponent(p.slug))}">${escHtml(buildExcerpt(p.content || p.display_name, 90))}</a></h2>
                    <p><a href="/community/u/${escHtml(encodeURIComponent(p.username_slug))}">${escHtml(p.display_name)}</a> — <time datetime="${escHtml(p.created_at)}">${escHtml(p.created_at)}</time></p>
                    <p>${escHtml(buildExcerpt(p.content, 260))}</p>
                  </article>`
                  )
                  .join('\n')}</div>`
              : `<p>${isEn ? 'Share your gold market analysis and connect with investors on GoldPulse Live Community.' : 'شارك تحليلاتك وآراءك حول أسعار الذهب والسبائك مع مجتمع نبض الذهب مباشر.'}</p>`
          }
        </section>
      `;
    }

    const sub = cleanPath.slice('/community/'.length).replace(/\/+$/, '');
    const parts = sub.split('/').filter(Boolean);

    // 2. Public Post Detail (/community/post/:slug)
    if (parts[0]?.toLowerCase() === 'post' && parts[1]) {
      const slug = decodeURIComponent(parts[1]);
      const post = db
        .prepare(`
          SELECT p.id, p.slug, p.content, p.created_at, p.updated_at, p.likes_count, p.comments_count,
                 pr.username_slug, pr.display_name
          FROM community_posts p
          JOIN community_profiles pr ON pr.user_id = p.author_id
          WHERE p.slug = ? COLLATE NOCASE
            AND p.status = 'active' AND p.visibility = 'public' AND p.deleted_at IS NULL
            AND pr.is_public = 1 AND pr.is_suspended = 0 AND pr.deleted_at IS NULL
          LIMIT 1
        `)
        .get(slug) as any;

      if (!post) return null;

      const imgs = db
        .prepare('SELECT url, alt_text FROM community_post_images WHERE post_id = ? ORDER BY sort_order ASC LIMIT 4')
        .all(post.id) as Array<{ url: string; alt_text: string | null }>;

      const comments = db
        .prepare(`
          SELECT c.content, c.created_at, pr.display_name, pr.username_slug
          FROM community_comments c
          JOIN community_profiles pr ON pr.user_id = c.author_id
          WHERE c.post_id = ? AND c.parent_comment_id IS NULL
            AND c.status = 'active' AND c.deleted_at IS NULL
            AND pr.is_suspended = 0 AND pr.deleted_at IS NULL
          ORDER BY c.created_at ASC
          LIMIT 10
        `)
        .all(post.id) as Array<any>;

      return `
        <article>
          <h1>${escHtml(buildExcerpt(post.content || post.display_name, 90))}</h1>
          <p><a href="/community/u/${escHtml(encodeURIComponent(post.username_slug))}">${escHtml(post.display_name)}</a> (@${escHtml(post.username_slug)}) — <time datetime="${escHtml(post.created_at)}">${escHtml(post.created_at)}</time></p>
          <div>${String(post.content || '')
            .split('\n')
            .filter(Boolean)
            .map((line) => `<p>${escHtml(line)}</p>`)
            .join('\n')}</div>
          ${imgs
            .map(
              (im) =>
                `<figure><img src="${escHtml(im.url)}" alt="${escHtml(im.alt_text || post.display_name)}" loading="lazy" /></figure>`
            )
            .join('\n')}
          ${
            comments.length > 0
              ? `<section><h2>${isEn ? 'Comments' : 'التعليقات'} (${Number(post.comments_count || comments.length)})</h2><ul>${comments
                  .map(
                    (c) =>
                      `<li><strong><a href="/community/u/${escHtml(encodeURIComponent(c.username_slug))}">${escHtml(c.display_name)}</a></strong>: ${escHtml(c.content)}</li>`
                  )
                  .join('\n')}</ul></section>`
              : ''
          }
          <p><a href="/community">${isEn ? 'Back to GoldPulse Live Community' : 'العودة إلى مجتمع نبض الذهب مباشر'}</a></p>
        </article>
      `;
    }

    // 3. Public Profile (/community/u/:username)
    if (parts[0]?.toLowerCase() === 'u' && parts[1]) {
      const uname = decodeURIComponent(parts[1]);
      const prof = db
        .prepare(`
          SELECT user_id, username_slug, display_name, country, city, bio,
                 friends_count, followers_count, following_count, posts_count
          FROM community_profiles
          WHERE username_slug = ? COLLATE NOCASE
            AND is_public = 1 AND is_suspended = 0 AND deleted_at IS NULL
          LIMIT 1
        `)
        .get(uname) as any;

      if (!prof) return null;

      const userPosts = db
        .prepare(`
          SELECT slug, content, created_at
          FROM community_posts
          WHERE author_id = ? AND status = 'active' AND visibility = 'public' AND deleted_at IS NULL
          ORDER BY created_at DESC, id DESC
          LIMIT 12
        `)
        .all(prof.user_id) as Array<any>;

      const loc = [prof.city, prof.country].filter(Boolean).join('، ');
      return `
        <section>
          <h1>${escHtml(prof.display_name)} (@${escHtml(prof.username_slug)})</h1>
          ${loc ? `<p>${escHtml(loc)}</p>` : ''}
          ${prof.bio ? `<p>${escHtml(prof.bio)}</p>` : ''}
          <p>${isEn ? 'Friends' : 'الأصدقاء'}: ${Number(prof.friends_count || 0)} | ${isEn ? 'Followers' : 'المتابعون'}: ${Number(prof.followers_count || 0)} | ${isEn ? 'Following' : 'يتابع'}: ${Number(prof.following_count || 0)}</p>
          ${
            userPosts.length > 0
              ? `<h2>${isEn ? 'Public Posts' : 'المنشورات العامة'}</h2><ul>${userPosts
                  .map(
                    (p) =>
                      `<li><a href="/community/post/${escHtml(encodeURIComponent(p.slug))}">${escHtml(buildExcerpt(p.content || prof.display_name, 120))}</a> — <time datetime="${escHtml(p.created_at)}">${escHtml(p.created_at)}</time></li>`
                  )
                  .join('\n')}</ul>`
              : ''
          }
          <p><a href="/community">${isEn ? 'Explore GoldPulse Live Community' : 'استكشف مجتمع نبض الذهب مباشر'}</a></p>
        </section>
      `;
    }
  } catch {
    return null;
  }

  return null;
}

export function getCommunitySitemapData(): {
  posts: Array<{ slug: string; lastmod: string }>;
  profiles: Array<{ username: string; lastmod: string }>;
} {
  try {
    const db = getCommunityDb();
    const posts = db
      .prepare(`
        SELECT p.slug, COALESCE(p.updated_at, p.created_at) AS lastmod
        FROM community_posts p
        JOIN community_profiles pr ON pr.user_id = p.author_id
        WHERE p.status = 'active'
          AND p.visibility = 'public'
          AND p.deleted_at IS NULL
          AND pr.is_public = 1
          AND pr.is_suspended = 0
          AND pr.deleted_at IS NULL
        ORDER BY lastmod DESC
        LIMIT 5000
      `)
      .all() as Array<{ slug: string; lastmod: string }>;

    const profiles = db
      .prepare(`
        SELECT username_slug AS username, COALESCE(updated_at, created_at) AS lastmod
        FROM community_profiles
        WHERE is_public = 1
          AND is_suspended = 0
          AND deleted_at IS NULL
          AND (posts_count > 0 OR followers_count > 0 OR bio IS NOT NULL)
        ORDER BY lastmod DESC
        LIMIT 5000
      `)
      .all() as Array<{ username: string; lastmod: string }>;

    return { posts, profiles };
  } catch {
    return { posts: [], profiles: [] };
  }
}
