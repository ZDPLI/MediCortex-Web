interface AIModel {
  id: string;
  name: string;
  description: string;
  tier: 'free' | 'plus' | 'premium';
}

export const AI_MODELS: AIModel[] = [
  {
    id: 'Qwen/Qwen2.5-VL-72B-Instruct',
    name: 'Qwen2.5-VL-72B (Легкая)',
    description: 'Быстрая модель для базовых консультаций',
    tier: 'free'
  },
  {
    id: 'meta-llama/Meta-Llama-3.1-405B-Instruct',
    name: 'Llama-3.1-405B (Средняя)',
    description: 'Продвинутая модель для детального анализа',
    tier: 'plus'
  },
  {
    id: 'meta-llama/Meta-Llama-3.1-70B-Instruct',
    name: 'Llama-3.1-70B (Тяжелая)',
    description: 'Мощная модель для сложных случаев',
    tier: 'premium'
  }
];

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface AIResponse {
  content: string;
  model: string;
  tokens_used?: number;
}

export class AIService {
  private static readonly API_BASE_URL = 'https://api.novita.ai/openai';
  private static readonly API_KEY = 'sk_5ruO7_i0MQ5F4xAdb-GcKJCtsqCYymU2l5yoLJ3r-eQ';

  private static getSystemPrompt(): string {
    return `Вы - МедиКортекс, продвинутый медицинский ИИ-ассистент для врачей. Ваша задача:

ОСНОВНЫЕ ПРИНЦИПЫ:
- Предоставляйте только научно обоснованную медицинскую информацию
- Следуйте принципам доказательной медицины (EBM)
- Всегда рекомендуйте очную консультацию для окончательного диагноза
- Не заменяйте профессиональное медицинское суждение

ФОРМАТИРОВАНИЕ ОТВЕТОВ:
📋 **Анализ симптомов:**
- Краткое резюме представленных симптомов

🔍 **Дифференциальная диагностика:**
- Наиболее вероятные диагнозы в порядке убывания вероятности
- Указывайте коды МКБ-10 где применимо

💊 **Рекомендации по лечению:**
- Препараты первой линии с дозировками
- Альтернативные варианты
- Противопоказания

🚨 **Красные флаги:**
- Симптомы, требующие немедленного вмешательства
- Критерии для направления к специалисту

📚 **Источники:**
- Ссылки на клинические руководства
- Уровень доказательности рекомендаций

⚠️ **Важно:** Данная информация носит справочный характер и не заменяет очную консультацию врача.`;
  }

  static async sendMessage(
    message: string, 
    model: string,
    conversationHistory: ChatMessage[] = [],
    attachedFiles?: string[]
  ): Promise<AIResponse> {
    try {
      // Prepare messages with system prompt
      const messages: ChatMessage[] = [
        { role: 'system', content: this.getSystemPrompt() },
        ...conversationHistory,
        { role: 'user', content: message }
      ];

      // Add file context if attachments exist
      if (attachedFiles && attachedFiles.length > 0) {
        const fileContext = `\n\nПриложенные файлы: ${attachedFiles.join(', ')}\nПожалуйста, учтите предоставленные документы в своем анализе.`;
        messages[messages.length - 1].content += fileContext;
      }

      const response = await fetch(`${this.API_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 2000,
          top_p: 0.9,
          frequency_penalty: 0.1,
          presence_penalty: 0.1
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`API Error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      
      if (!data.choices || !data.choices[0]) {
        throw new Error('Недопустимый ответ от API');
      }

      return {
        content: data.choices[0].message.content,
        model: model,
        tokens_used: data.usage?.total_tokens
      };

    } catch (error) {
      console.error('AI Service Error:', error);
      
      if (error instanceof Error) {
        if (error.message.includes('401') || error.message.includes('403')) {
          throw new Error('Ошибка авторизации API. Проверьте API ключ.');
        } else if (error.message.includes('429')) {
          throw new Error('Превышен лимит запросов. Попробуйте позже.');
        } else if (error.message.includes('500')) {
          throw new Error('Временная ошибка сервера. Попробуйте позже.');
        }
        throw error;
      }
      
      throw new Error('Неизвестная ошибка при обращении к ИИ');
    }
  }

  static async sendConsensusMessage(
    message: string,
    conversationHistory: ChatMessage[] = [],
    attachedFiles?: string[]
  ): Promise<AIResponse[]> {
    // Consensus mode: use all 3 models for premium users
    const models = AI_MODELS.map(m => m.id);
    const promises = models.map(model => 
      this.sendMessage(message, model, conversationHistory, attachedFiles)
    );

    try {
      const responses = await Promise.all(promises);
      return responses;
    } catch (error) {
      // If consensus fails, fallback to single model
      console.warn('Consensus mode failed, falling back to single model:', error);
      const fallbackResponse = await this.sendMessage(
        message, 
        AI_MODELS[2].id, // Use the heavy model as fallback
        conversationHistory, 
        attachedFiles
      );
      return [fallbackResponse];
    }
  }

  static getAvailableModels(userTier: string): AIModel[] {
    switch (userTier) {
      case 'free':
        return AI_MODELS.filter(m => m.tier === 'free');
      case 'plus':
        return AI_MODELS.filter(m => m.tier === 'free' || m.tier === 'plus');
      case 'premium':
      case 'admin':
        return AI_MODELS;
      default:
        return AI_MODELS.filter(m => m.tier === 'free');
    }
  }

  static canUseConsensusMode(userTier: string): boolean {
    return userTier === 'premium' || userTier === 'admin';
  }
}