import React, { useState, useEffect, useCallback } from 'react';
import './alSaghaTheme.css';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { authService } from '../../services/authService';
import { PaymentItem } from '../../types/payment';
import {
  SaghaBootstrapData,
  SaghaEntityType,
  saghaService,
} from '../../services/saghaService';
import {
  SaghaLiveGoldBar,
  SaghaTopSubNav,
  SaghaReportModal,
} from './SaghaSharedComponents';
import { SaghaHomeView } from './views/SaghaHomeView';
import {
  SaghaListingsBrowseView,
  SaghaListingDetailView,
} from './views/SaghaListingsView';
import { SaghaListingEditorView } from './views/SaghaListingEditorView';
import {
  SaghaShopsDirectoryView,
  SaghaShopProfileView,
  SaghaStorefrontView,
  SaghaProductsBrowseView,
  SaghaProductDetailView,
} from './views/SaghaShopsAndStoresView';
import {
  SaghaUnifiedSearchView,
  SaghaLocalLandingView,
} from './views/SaghaSearchAndLocalSeoView';
import { SaghaWorkspaceView } from './views/SaghaWorkspaceView';

export interface AlSaghaAppProps {
  section?: string;
  slug?: string;
  subSlug?: string;
  queryString?: string;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenCheckout?: (item: PaymentItem, onPaid?: () => void) => void;
  onNavigatePath: (path: string) => void;
}

export const AlSaghaApp: React.FC<AlSaghaAppProps> = ({
  section = 'home',
  slug = '',
  subSlug = '',
  queryString = '',
  onOpenAuth,
  onOpenCheckout,
  onNavigatePath,
}) => {
  const { dir } = useAppConfig();
  const [bootstrap, setBootstrap] = useState<SaghaBootstrapData | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(
    () => authService.isLoggedIn() && Boolean(authService.getCurrentUser())
  );
  const [favoriteKeys, setFavoriteKeys] = useState<Set<string>>(new Set());
  const [reportTarget, setReportTarget] = useState<{
    entityType: SaghaEntityType;
    entityId: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    saghaService.getBootstrap().then(setBootstrap).catch(() => {});
  }, []);

  const refreshFavorites = useCallback(() => {
    if (!authService.isLoggedIn()) {
      setFavoriteKeys(new Set());
      return;
    }
    saghaService
      .getFavorites()
      .then((res) => setFavoriteKeys(res.favoriteKeys))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncAuth = () => {
      const logged = authService.isLoggedIn() && Boolean(authService.getCurrentUser());
      setIsLoggedIn(logged);
    };
    syncAuth();
    const unsub = authService.subscribe(syncAuth);
    return unsub;
  }, []);

  useEffect(() => {
    refreshFavorites();
  }, [isLoggedIn, refreshFavorites]);

  const handleToggleFavorite = useCallback(
    async (entityType: SaghaEntityType, id: string) => {
      if (!authService.isLoggedIn()) {
        onOpenAuth('login');
        return;
      }
      const key = `${entityType}:${id}`;
      setFavoriteKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      try {
        const res = await saghaService.toggleFavorite(entityType, id);
        setFavoriteKeys((prev) => {
          const next = new Set(prev);
          if (res.favorited) next.add(key);
          else next.delete(key);
          return next;
        });
      } catch {
        refreshFavorites();
      }
    },
    [onOpenAuth, refreshFavorites]
  );

  const effectiveQuery =
    queryString ||
    (typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : '');

  const safeOpenCheckout = useCallback(
    (item: PaymentItem, onPaid?: () => void) => {
      if (onOpenCheckout) {
        onOpenCheckout(item, onPaid);
      }
    },
    [onOpenCheckout]
  );

  const renderSection = () => {
    switch (section) {
      case 'search':
        return (
          <SaghaUnifiedSearchView
            bootstrap={bootstrap}
            queryString={effectiveQuery}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'location':
        return (
          <SaghaLocalLandingView
            mode="location"
            primarySlug={slug}
            subSlug={subSlug || undefined}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'governorate':
        return (
          <SaghaLocalLandingView
            mode="governorate"
            primarySlug={slug}
            subSlug={subSlug || undefined}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'category':
        return (
          <SaghaLocalLandingView
            mode="category"
            primarySlug={slug}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'used-gold':
        return (
          <SaghaListingsBrowseView
            bootstrap={bootstrap}
            queryString={effectiveQuery}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'listing-detail':
        return (
          <SaghaListingDetailView
            slug={slug}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onReport={setReportTarget}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'sell':
        return (
          <SaghaListingEditorView
            mode="create"
            bootstrap={bootstrap}
            isLoggedIn={isLoggedIn}
            onOpenAuth={onOpenAuth}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'edit-listing':
        return (
          <SaghaListingEditorView
            mode="edit"
            editSlug={slug}
            bootstrap={bootstrap}
            isLoggedIn={isLoggedIn}
            onOpenAuth={onOpenAuth}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'shops':
        return (
          <SaghaShopsDirectoryView
            storesOnly={false}
            bootstrap={bootstrap}
            queryString={effectiveQuery}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'shop-detail':
        return (
          <SaghaShopProfileView
            slug={slug}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onReport={setReportTarget}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'stores':
        return (
          <SaghaShopsDirectoryView
            storesOnly={true}
            bootstrap={bootstrap}
            queryString={effectiveQuery}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'store-detail':
        return (
          <SaghaStorefrontView
            slug={slug}
            queryString={effectiveQuery}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onReport={setReportTarget}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'products':
        return (
          <SaghaProductsBrowseView
            bullionOnly={false}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            queryString={effectiveQuery}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'bullion':
        return (
          <SaghaProductsBrowseView
            bullionOnly={true}
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            queryString={effectiveQuery}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'product-detail':
        return (
          <SaghaProductDetailView
            slug={slug}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onReport={setReportTarget}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'register-shop':
        return (
          <SaghaWorkspaceView
            initialMode="register-shop"
            queryString={effectiveQuery}
            bootstrap={bootstrap}
            isLoggedIn={isLoggedIn}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onRefreshFavorites={refreshFavorites}
            onOpenAuth={onOpenAuth}
            onOpenCheckout={safeOpenCheckout}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'my-account':
        return (
          <SaghaWorkspaceView
            initialMode="my-account"
            queryString={effectiveQuery}
            bootstrap={bootstrap}
            isLoggedIn={isLoggedIn}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onRefreshFavorites={refreshFavorites}
            onOpenAuth={onOpenAuth}
            onOpenCheckout={safeOpenCheckout}
            onNavigatePath={onNavigatePath}
          />
        );
      case 'home':
      default:
        return (
          <SaghaHomeView
            bootstrap={bootstrap}
            favoriteKeys={favoriteKeys}
            onToggleFavorite={handleToggleFavorite}
            onNavigatePath={onNavigatePath}
          />
        );
    }
  };

  return (
    <div className="al-sagha-surface" dir={dir}>
      <SaghaLiveGoldBar />
      <SaghaTopSubNav
        activeSection={section}
        favoritesCount={favoriteKeys.size}
        isLoggedIn={isLoggedIn}
        onNavigatePath={onNavigatePath}
      />

      <div className="p-4 sm:p-6 lg:p-8">{renderSection()}</div>

      <SaghaReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onOpenAuth={onOpenAuth}
      />
    </div>
  );
};

export default AlSaghaApp;
