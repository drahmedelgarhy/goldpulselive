import { EducationalPage, AcademyCategoryItem } from '../types';

export interface AcademyQuizQuestion {
  id: string;
  questionAr: string;
  questionEn: string;
  optionsAr: string[];
  optionsEn: string[];
  correctIndex: number;
  explanationAr: string;
  explanationEn: string;
}

export interface AcademyProgressState {
  completedSlugs: string[];
  quizScores: Record<string, number>;
  updatedAt: string;
}

/**
 * Academy module is intentionally disabled on GoldPulse Live (نبض الذهب مباشر).
 * Lightweight stub preserves safe no-op compatibility for legacy internal tools.
 */
class DisabledAcademyService {
  subscribe(_listener: () => void): () => void {
    return () => {};
  }
  getCategories(_isAdmin = false): AcademyCategoryItem[] {
    return [];
  }
  getAllPages(_opts?: any): EducationalPage[] {
    return [];
  }
  getBySlug(_slug: string): EducationalPage | undefined {
    return undefined;
  }
  getById(_id: string): EducationalPage | undefined {
    return undefined;
  }
  createPage(_p: any): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  updatePage(_id: string, _u: any): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  deletePage(_id: string): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  duplicatePage(_id: string): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  movePage(_id: string, _dir: 'up' | 'down'): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  toggleFeatured(_id: string): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  incrementViews(_id: string): void {}
  createCategory(_c: any): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  updateCategory(_id: string, _c: any): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  deleteCategory(_id: string): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  moveCategory(_id: string, _dir: 'up' | 'down'): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
  toggleCategoryVisibility(_id: string): { success: boolean; error?: string } {
    return { success: false, error: 'academy_disabled' };
  }
}

export const academyService = new DisabledAcademyService();
