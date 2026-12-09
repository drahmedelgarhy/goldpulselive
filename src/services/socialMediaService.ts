import { SocialMediaPlatform } from '../types';
import { normalizePlatformKey } from '../components/common/SocialMediaIcon';

const STORAGE_KEY = 'goldpulse_social_media_platforms_v3';

export const DEFAULT_SOCIAL_PLATFORMS: SocialMediaPlatform[] = [
  // Row 1: Facebook, Instagram, WhatsApp
  {
    id: 'soc_facebook',
    platformName: 'Facebook',
    username: '@GoldPulseLive',
    fullUrl: 'https://facebook.com/GoldPulseLive',
    iconKey: 'facebook',
    isActive: true,
    sortOrder: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_instagram',
    platformName: 'Instagram',
    username: '@GoldPulseLive',
    fullUrl: 'https://instagram.com/GoldPulseLive',
    iconKey: 'instagram',
    isActive: true,
    sortOrder: 2,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_whatsapp',
    platformName: 'WhatsApp',
    username: '@GoldPulseLive',
    fullUrl: 'https://wa.me/',
    iconKey: 'whatsapp',
    isActive: true,
    sortOrder: 3,
    createdAt: new Date().toISOString(),
  },
  // Row 2: Telegram, YouTube, TikTok
  {
    id: 'soc_telegram',
    platformName: 'Telegram',
    username: '@GoldPulseLive',
    fullUrl: 'https://t.me/GoldPulseLive',
    iconKey: 'telegram',
    isActive: true,
    sortOrder: 4,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_youtube',
    platformName: 'YouTube',
    username: '@GoldPulseLive',
    fullUrl: 'https://youtube.com/@GoldPulseLive',
    iconKey: 'youtube',
    isActive: true,
    sortOrder: 5,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_tiktok',
    platformName: 'TikTok',
    username: '@GoldPulseLive',
    fullUrl: 'https://tiktok.com/@GoldPulseLive',
    iconKey: 'tiktok',
    isActive: true,
    sortOrder: 6,
    createdAt: new Date().toISOString(),
  },
  // Row 3: X (Twitter), Snapchat, LinkedIn
  {
    id: 'soc_x',
    platformName: 'X',
    username: '@GoldPulseLive',
    fullUrl: 'https://x.com/GoldPulseLive',
    iconKey: 'twitter',
    isActive: true,
    sortOrder: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_snapchat',
    platformName: 'Snapchat',
    username: '@GoldPulseLive',
    fullUrl: 'https://snapchat.com/add/GoldPulseLive',
    iconKey: 'snapchat',
    isActive: true,
    sortOrder: 8,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_linkedin',
    platformName: 'LinkedIn',
    username: '@GoldPulseLive',
    fullUrl: 'https://linkedin.com/company/GoldPulseLive',
    iconKey: 'linkedin',
    isActive: true,
    sortOrder: 9,
    createdAt: new Date().toISOString(),
  },
  // Row 4: Discord, Pinterest, Reddit
  {
    id: 'soc_discord',
    platformName: 'Discord',
    username: '@GoldPulseLive',
    fullUrl: 'https://discord.gg/GoldPulseLive',
    iconKey: 'discord',
    isActive: true,
    sortOrder: 10,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_pinterest',
    platformName: 'Pinterest',
    username: '@GoldPulseLive',
    fullUrl: 'https://pinterest.com/GoldPulseLive',
    iconKey: 'pinterest',
    isActive: true,
    sortOrder: 11,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_reddit',
    platformName: 'Reddit',
    username: '@GoldPulseLive',
    fullUrl: 'https://reddit.com/u/GoldPulseLive',
    iconKey: 'reddit',
    isActive: true,
    sortOrder: 12,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'soc_threads',
    platformName: 'Threads',
    username: '@GoldPulseLive',
    fullUrl: 'https://threads.net/@GoldPulseLive',
    iconKey: 'threads',
    isActive: true,
    sortOrder: 13,
    createdAt: new Date().toISOString(),
  }
];

class SocialMediaService {
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.initDefaults();
  }

  private initDefaults() {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SOCIAL_PLATFORMS));
      }
    } catch (e) {
      console.error('Failed to initialize social media platforms:', e);
    }
  }

  public getPlatforms(): SocialMediaPlatform[] {
    if (typeof window === 'undefined') return DEFAULT_SOCIAL_PLATFORMS;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: SocialMediaPlatform[] = JSON.parse(stored);
        return parsed.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      }
    } catch (e) {
      console.error('Error fetching social media platforms:', e);
    }
    return DEFAULT_SOCIAL_PLATFORMS;
  }

  public getActivePlatforms(): SocialMediaPlatform[] {
    return this.getPlatforms().filter((p) => p.isActive);
  }

  public savePlatforms(platforms: SocialMediaPlatform[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(platforms));
      this.notifyListeners();
    } catch (e) {
      console.error('Failed to save social media platforms:', e);
    }
  }

  public addPlatform(
    data: Omit<SocialMediaPlatform, 'id' | 'sortOrder' | 'iconKey'> & { iconKey?: string; sortOrder?: number }
  ): SocialMediaPlatform {
    const platforms = this.getPlatforms();
    const newId = `soc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nextSortOrder = data.sortOrder ?? (platforms.length > 0 ? Math.max(...platforms.map((p) => p.sortOrder || 0)) + 1 : 1);
    const autoIconKey = data.iconKey || normalizePlatformKey(data.platformName);

    const newPlatform: SocialMediaPlatform = {
      id: newId,
      platformName: data.platformName.trim(),
      username: data.username.trim(),
      fullUrl: data.fullUrl.trim(),
      iconKey: autoIconKey,
      isActive: data.isActive ?? true,
      sortOrder: nextSortOrder,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [...platforms, newPlatform];
    this.savePlatforms(updated);
    return newPlatform;
  }

  public updatePlatform(id: string, updates: Partial<SocialMediaPlatform>): SocialMediaPlatform | null {
    const platforms = this.getPlatforms();
    let updatedItem: SocialMediaPlatform | null = null;

    const updated = platforms.map((p) => {
      if (p.id === id) {
        const platformName = updates.platformName !== undefined ? updates.platformName.trim() : p.platformName;
        const iconKey = updates.iconKey || (updates.platformName ? normalizePlatformKey(platformName) : p.iconKey);

        updatedItem = {
          ...p,
          ...updates,
          platformName,
          iconKey,
          updatedAt: new Date().toISOString(),
        };
        return updatedItem;
      }
      return p;
    });

    if (updatedItem) {
      this.savePlatforms(updated);
    }

    return updatedItem;
  }

  public deletePlatform(id: string): boolean {
    const platforms = this.getPlatforms();
    const filtered = platforms.filter((p) => p.id !== id);
    if (filtered.length !== platforms.length) {
      this.savePlatforms(filtered);
      return true;
    }
    return false;
  }

  public toggleActive(id: string): boolean {
    const platforms = this.getPlatforms();
    const target = platforms.find((p) => p.id === id);
    if (target) {
      this.updatePlatform(id, { isActive: !target.isActive });
      return true;
    }
    return false;
  }

  public movePlatform(id: string, direction: 'up' | 'down'): void {
    const platforms = this.getPlatforms();
    const index = platforms.findIndex((p) => p.id === id);
    if (index === -1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= platforms.length) return;

    // Swap sortOrder
    const currentOrder = platforms[index].sortOrder;
    const targetOrder = platforms[targetIndex].sortOrder;

    platforms[index].sortOrder = targetOrder;
    platforms[targetIndex].sortOrder = currentOrder;

    this.savePlatforms(platforms);
  }

  public reorderPlatforms(orderedIds: string[]): void {
    const platforms = this.getPlatforms();
    const platformMap = new Map(platforms.map((p) => [p.id, p]));

    const reordered: SocialMediaPlatform[] = [];
    orderedIds.forEach((id, index) => {
      const p = platformMap.get(id);
      if (p) {
        p.sortOrder = index + 1;
        reordered.push(p);
        platformMap.delete(id);
      }
    });

    // Append any remaining platforms that weren't in orderedIds
    platformMap.forEach((p) => {
      p.sortOrder = reordered.length + 1;
      reordered.push(p);
    });

    this.savePlatforms(reordered);
  }

  public resetToDefaults(): void {
    this.savePlatforms(DEFAULT_SOCIAL_PLATFORMS);
  }

  public detectIconKey(platformName: string): string {
    return normalizePlatformKey(platformName);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in socialMediaService listener:', e);
      }
    });
  }
}

export const socialMediaService = new SocialMediaService();
