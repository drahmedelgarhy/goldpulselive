import { memoryManager } from '../memory/memoryManager';

export class ConversationContext {
  // Resolves contextual follow-up prompts by linking them to the active entity
  public resolvePromptContext(userPrompt: string): {
    resolvedPrompt: string;
    targetEntityId?: string;
    targetEntityType?: string;
    isFollowUp: boolean;
  } {
    const promptLower = userPrompt.toLowerCase().trim();
    const lastEntity = memoryManager.getLastActiveEntity();

    // Contextual trigger phrases
    const followUpTriggers = [
      'غير', 'تغيير', 'عدل', 'تعديل', 'أضف', 'اضف', 'اجعلها', 'اجعله', 'اجعل',
      'غير اللون', 'بدل', 'ترجم', 'اجعل الصفحة', 'أضف قسم', 'حسّن', 'احذف'
    ];

    const isFollowUpPhrase = followUpTriggers.some(t => promptLower.startsWith(t) || promptLower.includes(t));

    if (isFollowUpPhrase && lastEntity) {
      return {
        resolvedPrompt: `${userPrompt} (الخاصة بـ ${lastEntity.titleAr} ID: ${lastEntity.id})`,
        targetEntityId: lastEntity.id,
        targetEntityType: lastEntity.type,
        isFollowUp: true
      };
    }

    return {
      resolvedPrompt: userPrompt,
      isFollowUp: false
    };
  }
}

export const conversationContext = new ConversationContext();
