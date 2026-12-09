import { MemoryContext, ConversationTurn } from '../types';
import { AI_OS_CONFIG } from '../config';

const MEMORY_STORAGE_KEY = 'goldpulse_ai_os_memory_context';

export class MemoryManager {
  private memory: MemoryContext;

  constructor() {
    this.memory = this.loadMemoryFromStorage();
  }

  private loadMemoryFromStorage(): MemoryContext {
    try {
      const saved = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('⚠️ [MemoryManager] Failed to read memory from localStorage:', e);
    }

    return {
      brandStyle: {
        primaryColor: AI_OS_CONFIG.brand.primaryColor,
        themeDarkBg: AI_OS_CONFIG.brand.darkBg,
        toneOfVoiceAr: AI_OS_CONFIG.brand.toneAr,
        keyTerminologyAr: AI_OS_CONFIG.brand.keyTermsAr
      },
      recentTurns: []
    };
  }

  public saveMemory(): void {
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(this.memory));
    } catch (e) {
      console.error('❌ [MemoryManager] Failed to save memory to localStorage:', e);
    }
  }

  public getMemory(): MemoryContext {
    return this.memory;
  }

  public setLastActiveEntity(id: string, type: string, titleAr: string, payload: any): void {
    this.memory.lastActiveEntity = {
      id,
      type,
      titleAr,
      payload
    };
    this.saveMemory();
  }

  public getLastActiveEntity() {
    return this.memory.lastActiveEntity;
  }

  public recordConversationTurn(turn: ConversationTurn): void {
    this.memory.recentTurns.unshift(turn);
    if (this.memory.recentTurns.length > 20) {
      this.memory.recentTurns = this.memory.recentTurns.slice(0, 20);
    }
    this.saveMemory();
  }

  public clearMemory(): void {
    this.memory.recentTurns = [];
    delete this.memory.lastActiveEntity;
    this.saveMemory();
  }
}

export const memoryManager = new MemoryManager();
