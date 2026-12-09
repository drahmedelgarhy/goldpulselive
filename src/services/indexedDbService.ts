import { AIAnalysisResult } from '../types/chartAnalyst';

const DB_NAME = 'GoldPulse_AppDB';
const DB_VERSION = 1;
const STORE_ANALYSES = 'chart_analyses';
const STORE_LOGS = 'system_logs';

class IndexedDbService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        return reject(new Error('IndexedDB is not supported in this environment'));
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_ANALYSES)) {
          db.createObjectStore(STORE_ANALYSES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_LOGS)) {
          db.createObjectStore(STORE_LOGS, { keyPath: 'id', autoIncrement: true });
        }
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };

        resolve(db);
      };

      request.onerror = (event) => {
        console.error('IndexedDB open error:', (event.target as IDBOpenDBRequest).error);
        reject((event.target as IDBOpenDBRequest).error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Save or update an analysis record in IndexedDB
   */
  async saveAnalysis(analysis: AIAnalysisResult): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ANALYSES, 'readwrite');
        const store = tx.objectStore(STORE_ANALYSES);
        const req = store.put(analysis);
        req.onsuccess = () => resolve();
        req.onerror = (e) => {
          console.error('Failed to save analysis to IndexedDB:', (e.target as IDBRequest).error);
          reject((e.target as IDBRequest).error);
        };
      });
    } catch (err) {
      console.warn('IndexedDB save fallback (in-memory execution continuing):', err);
    }
  }

  /**
   * Get all saved analyses sorted by timestamp descending
   */
  async getAllAnalyses(): Promise<AIAnalysisResult[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ANALYSES, 'readonly');
        const store = tx.objectStore(STORE_ANALYSES);
        const req = store.getAll();
        req.onsuccess = () => {
          const results = (req.result || []) as AIAnalysisResult[];
          // Sort newest first
          results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          resolve(results);
        };
        req.onerror = (e) => {
          console.error('Failed to get analyses from IndexedDB:', (e.target as IDBRequest).error);
          reject((e.target as IDBRequest).error);
        };
      });
    } catch (err) {
      console.warn('IndexedDB read fallback:', err);
      return [];
    }
  }

  /**
   * Delete an analysis record by ID
   */
  async deleteAnalysis(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ANALYSES, 'readwrite');
        const store = tx.objectStore(STORE_ANALYSES);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject((e.target as IDBRequest).error);
      });
    } catch (err) {
      console.warn('IndexedDB delete fallback:', err);
    }
  }

  /**
   * Bulk save multiple analyses
   */
  async saveAllAnalyses(analyses: AIAnalysisResult[]): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ANALYSES, 'readwrite');
        const store = tx.objectStore(STORE_ANALYSES);
        for (const item of analyses) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = (e) => reject((e.target as IDBRequest).error);
      });
    } catch (err) {
      console.warn('IndexedDB bulk save fallback:', err);
    }
  }

  /**
   * Clear all stored analyses
   */
  async clearAllAnalyses(): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ANALYSES, 'readwrite');
        const store = tx.objectStore(STORE_ANALYSES);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject((e.target as IDBRequest).error);
      });
    } catch (err) {
      console.warn('IndexedDB clear fallback:', err);
    }
  }
}

export const indexedDbService = new IndexedDbService();
