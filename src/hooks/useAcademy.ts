import { useState, useEffect, useCallback } from 'react';
import { EducationalPage, AcademyCategoryItem, ArticleStatus } from '../types';
import { academyService } from '../services/academyService';

export function useAcademy(
  category: string | 'all' = 'all',
  options?: {
    status?: ArticleStatus | 'all';
    search?: string;
    isFeatured?: boolean;
    isAdmin?: boolean;
  }
) {
  const [pages, setPages] = useState<EducationalPage[]>([]);
  const [categories, setCategories] = useState<AcademyCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshData = useCallback(() => {
    setLoading(true);
    const cats = academyService.getCategories(options?.isAdmin ?? false);
    setCategories(cats);

    const fetchedPages = academyService.getAllPages({
      category: category === 'all' ? undefined : category,
      search: options?.search,
      status: options?.status,
      isFeatured: options?.isFeatured,
      onlyPublishedForUser: !options?.isAdmin,
    });
    setPages(fetchedPages);
    setLoading(false);
  }, [category, options?.status, options?.search, options?.isFeatured, options?.isAdmin]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Article Helpers
  const getBySlug = (slug: string) => academyService.getBySlug(slug);
  const getById = (id: string) => academyService.getById(id);

  const createPage = (newPage: Omit<EducationalPage, 'id' | 'createdAt' | 'updatedAt' | 'order' | 'viewsCount'>) => {
    const res = academyService.createPage(newPage);
    refreshData();
    return res;
  };

  const updatePage = (id: string, updatedData: Partial<EducationalPage>) => {
    const res = academyService.updatePage(id, updatedData);
    refreshData();
    return res;
  };

  const deletePage = (id: string) => {
    const res = academyService.deletePage(id);
    refreshData();
    return res;
  };

  const duplicatePage = (id: string) => {
    const res = academyService.duplicatePage(id);
    refreshData();
    return res;
  };

  const movePage = (id: string, direction: 'up' | 'down') => {
    const res = academyService.movePage(id, direction);
    refreshData();
    return res;
  };

  const toggleFeatured = (id: string) => {
    const res = academyService.toggleFeatured(id);
    refreshData();
    return res;
  };

  const incrementViews = (id: string) => {
    academyService.incrementViews(id);
    refreshData();
  };

  // Category Helpers
  const createCategory = (catData: Omit<AcademyCategoryItem, 'id' | 'order'>) => {
    const res = academyService.createCategory(catData);
    refreshData();
    return res;
  };

  const updateCategory = (id: string, catData: Partial<AcademyCategoryItem>) => {
    const res = academyService.updateCategory(id, catData);
    refreshData();
    return res;
  };

  const deleteCategory = (id: string) => {
    const res = academyService.deleteCategory(id);
    refreshData();
    return res;
  };

  const moveCategory = (id: string, direction: 'up' | 'down') => {
    const res = academyService.moveCategory(id, direction);
    refreshData();
    return res;
  };

  const toggleCategoryVisibility = (id: string) => {
    const res = academyService.toggleCategoryVisibility(id);
    refreshData();
    return res;
  };

  return {
    pages,
    categories,
    loading,
    refreshData,
    refreshPages: refreshData,
    getBySlug,
    getById,
    createPage,
    updatePage,
    deletePage,
    duplicatePage,
    movePage,
    toggleFeatured,
    incrementViews,
    createCategory,
    updateCategory,
    deleteCategory,
    moveCategory,
    toggleCategoryVisibility,
  };
}
