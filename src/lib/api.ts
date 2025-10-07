// Novita AI API Configuration
const NOVITA_BASE_URL = 'https://api.novita.ai/openai';
const NOVITA_API_KEY = 'sk_5ruO7_i0MQ5F4xAdb-GcKJCtsqCYymU2l5yoLJ3r-eQ';

// Model configurations matching the Python implementation
export const MODELS = {
  light: {
    name: "qwen/qwen2.5-vl-72b-instruct",
    displayName: "Лёгкая · Qwen2.5-VL-72B",
    description: "Быстрая модель для базовых консультаций"
  },
  medium: {
    name: "baidu/ernie-4.5-vl-424b-a47b",
    displayName: "Средняя · ERNIE 4.5-VL",
    description: "Сбалансированная модель для детального анализа"
  },
  heavy: {
    name: "zai-org/glm-4.5v",
    displayName: "Тяжёлая · GLM-4.5V",
    description: "Мощная модель для сложных случаев"
  },
  arbiter: {
    name: "openai/gpt-oss-120b",
    displayName: "Арбитр · GPT-OSS-120B",
    description: "Арбитражная модель для консенсуса"
  }
};

// System prompts from the Python implementation
const SYSTEM_PROMPTS = {
  light: `Вы — медицинский ИИ-ассистент уровня "лёгкий". Ваша задача — предоставлять быстрые, базовые медицинские консультации и рекомендации.

Ключевые принципы:
- Давайте краткие, понятные ответы
- Фокусируйтесь на основных симптомах и общих рекомендациях
- При серьёзных симптомах направляйте к врачу
- Не ставьте окончательные диагнозы
- Используйте простой, доступный язык

Формат ответа: краткий анализ симптомов, базовые рекомендации, указание на необходимость обращения к специалисту при необходимости.`,

  medium: `Вы — медицинский ИИ-ассистент уровня "средний". Ваша задача — проводить детальный анализ медицинских случаев с использованием доказательной медицины.

Ключевые принципы:
- Проводите систематический анализ симптомов
- Используйте принципы доказательной медицины (EBM)
- Предлагайте дифференциальную диагностику
- Рекомендуйте конкретные обследования
- Указывайте дозировки препаратов при необходимости
- Оценивайте степень срочности

Формат ответа: детальный анализ, дифференциальная диагностика, рекомендации по обследованию, предварительные рекомендации по лечению с дозировками.`,

  heavy: `Вы — медицинский ИИ-ассистент уровня "тяжёлый". Ваша задача — проводить глубокий анализ сложных медицинских случаев с учётом редких заболеваний и нестандартных сценариев.

Ключевые принципы:
- Рассматривайте редкие и атипичные заболевания
- Проводите углублённый анализ рисков
- Учитывайте коморбидности и лекарственные взаимодействия
- Предлагайте специализированные обследования
- Определяйте критерии эскалации к узким специалистам
- Оценивайте прогноз и долгосрочные риски

Формат ответа: комплексный анализ с учётом редких патологий, углублённая дифференциальная диагностика, специализированные рекомендации, критерии эскалации, оценка прогноза.`,

  arbiter: `Вы — арбитр медицинского консенсуса. Ваша задача — анализировать ответы трёх медицинских ИИ-ассистентов разного уровня и формировать единое консенсусное заключение.

Ключевые принципы:
- Сравните и проанализируйте все три ответа
- Выделите общие точки согласия
- Определите расхождения во мнениях
- Сформируйте сбалансированное заключение
- Укажите уровень достоверности рекомендаций
- При критических расхождениях отдайте предпочтение безопасности пациента

Формат ответа: консенсусное заключение, указание на согласованные моменты, отмеченные расхождения, итоговые рекомендации с указанием степени достоверности.`
};

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string | Array<{
    type: 'text' | 'image_url';
    text?: string;
    image_url?: {
      url: string;
      detail?: 'low' | 'high' | 'auto';
    };
  }>;
}

interface ApiResponse {
  response: string;
  model: string;
  timestamp: string;
}

class NovitaAPIClient {
  private baseURL: string;
  private apiKey: string;

  constructor() {
    this.baseURL = NOVITA_BASE_URL;
    this.apiKey = NOVITA_API_KEY;
  }

  private async makeRequest(model: string, messages: ChatMessage[]): Promise<string> {
    try {
      console.log(`🔄 Making API request to ${model}:`, { messages: messages.length });
      
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 2000,
          stream: false,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`API request failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`✅ Response received from ${model}:`, data.choices[0]?.message?.content?.substring(0, 100) + '...');
      return data.choices[0]?.message?.content || 'Извините, не удалось получить ответ.';
    } catch (error) {
      console.error(`❌ API Error for ${model}:`, error);
      throw new Error(`Ошибка подключения к модели ${model}: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
    }
  }

  private async makeStreamRequest(
    model: string, 
    messages: ChatMessage[], 
    onToken: (token: string) => void
  ): Promise<string> {
    try {
      console.log(`🔄 Making streaming API request to ${model}`);
      
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 2000,
          stream: true,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Streaming API request failed: ${response.status} ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Не удалось получить поток данных');
      }

      const decoder = new TextDecoder();
      let fullResponse = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              console.log(`✅ Streaming completed for ${model}`);
              return fullResponse;
            }

            try {
              const parsed = JSON.parse(data);
              const token = parsed.choices[0]?.delta?.content;
              if (token) {
                fullResponse += token;
                onToken(token);
              }
            } catch (e) {
              continue;
            }
          }
        }
      }

      return fullResponse || 'Извините, не удалось получить ответ.';
    } catch (error) {
      console.error(`❌ Streaming API Error for ${model}:`, error);
      throw new Error(`Ошибка потокового подключения к модели ${model}`);
    }
  }

  async getSingleModelResponse(
    modelType: 'light' | 'medium' | 'heavy',
    userMessage: string,
    conversationHistory: ChatMessage[] = [],
    onToken?: (token: string) => void,
    attachedFiles?: Array<{name: string; type: string; content: string}>
  ): Promise<ApiResponse> {
    const model = MODELS[modelType];
    const systemPrompt = SYSTEM_PROMPTS[modelType];

    // Enhanced user message with file analysis
    let enhancedMessage = userMessage;
    if (attachedFiles && attachedFiles.length > 0) {
      enhancedMessage += '\n\nПрикреплённые файлы:\n';
      attachedFiles.forEach((file, index) => {
        enhancedMessage += `${index + 1}. ${file.name} (${file.type})\n`;
        
        if (file.type.startsWith('image/')) {
          enhancedMessage += `[ИЗОБРАЖЕНИЕ: Проанализируйте это медицинское изображение в контексте описанных симптомов]\n`;
        } else if (file.type.includes('pdf') || file.type.includes('word') || file.type.includes('document')) {
          enhancedMessage += `[ДОКУМЕНТ: Проанализируйте содержимое этого медицинского документа]\n`;
        }
      });
      enhancedMessage += '\nПожалуйста, учтите информацию из прикреплённых файлов в вашем анализе.';
    }

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.filter(msg => msg.role !== 'system'),
      { 
        role: 'user', 
        content: enhancedMessage,
        files: attachedFiles?.map(f => ({ name: f.name, type: f.type, content: f.content }))
      }
    ];

    try {
      const response = onToken 
        ? await this.makeStreamRequest(model.name, messages, onToken)
        : await this.makeRequest(model.name, messages);

      return {
        response,
        model: model.displayName,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error(`❌ ${modelType} model error:`, error);
      throw error;
    }
  }

  async getConsensusResponse(
    userMessage: string,
    conversationHistory: ChatMessage[] = [],
    onProgress?: (step: string) => void,
    onConsensusToken?: (token: string) => void,
    attachedFiles?: Array<{name: string; type: string; content: string}>
  ): Promise<{
    lightResponse: ApiResponse;
    mediumResponse: ApiResponse;
    heavyResponse: ApiResponse;
    consensusResponse: ApiResponse;
  }> {
    try {
      console.log('🔄 Starting consensus mode with 3 models + arbiter');
      
      // Get responses from all three models individually with files
      onProgress?.('Получение ответа от лёгкой модели...');
      const lightResponse = await this.getSingleModelResponse('light', userMessage, conversationHistory, undefined, attachedFiles);
      console.log('✅ Light model response received:', lightResponse.model);
      
      onProgress?.('Получение ответа от средней модели...');
      const mediumResponse = await this.getSingleModelResponse('medium', userMessage, conversationHistory, undefined, attachedFiles);
      console.log('✅ Medium model response received:', mediumResponse.model);
      
      onProgress?.('Получение ответа от тяжёлой модели...');
      const heavyResponse = await this.getSingleModelResponse('heavy', userMessage, conversationHistory, undefined, attachedFiles);
      console.log('✅ Heavy model response received:', heavyResponse.model);

      // Build text-only context for arbiter (following Python prototype lines 310-335)
      onProgress?.('Анализ ответов арбитром...');
      
      // Extract textual context from files (like build_text_context_from_messages)
      let contextText = userMessage;
      if (attachedFiles && attachedFiles.length > 0) {
        const documentFiles = attachedFiles.filter(f => !f.type.startsWith('image/'));
        const imageFiles = attachedFiles.filter(f => f.type.startsWith('image/'));
        
        if (documentFiles.length > 0) {
          contextText += '\n\nПрикреплённые документы:\n';
          documentFiles.forEach(file => {
            if (file.content && file.content.trim()) {
              contextText += `[Файл: ${file.name}]\n${file.content.substring(0, 1000)}...\n\n`;
            }
          });
        }
        
        if (imageFiles.length > 0) {
          contextText += '\nПрикреплённые изображения для анализа:\n';
          imageFiles.forEach((file, index) => {
            contextText += `${index + 1}. ${file.name}\n`;
          });
        }
      }

      const arbiterPrompt = `Контекст запроса:
${contextText}

Ниже три независимых заключения по текущей задаче. Проанализируйте согласия/расхождения и синтезируйте единый ответ.

### Заключение Агент-Q (light)
${lightResponse.response}

### Заключение Агент-E (medium)
${mediumResponse.response}

### Заключение Агент-G (heavy)
${heavyResponse.response}`;

      const arbiterMessages: ChatMessage[] = [
        { role: 'system', content: SYSTEM_PROMPTS.arbiter },
        { role: 'user', content: arbiterPrompt }
      ];

      console.log('🔄 Sending to arbiter model:', MODELS.arbiter.name);
      const consensusResponse = onConsensusToken
        ? await this.makeStreamRequest(MODELS.arbiter.name, arbiterMessages, onConsensusToken)
        : await this.makeRequest(MODELS.arbiter.name, arbiterMessages);

      console.log('✅ Arbiter response received:', consensusResponse.substring(0, 100) + '...');

      return {
        lightResponse,
        mediumResponse,
        heavyResponse,
        consensusResponse: {
          response: consensusResponse,
          model: MODELS.arbiter.displayName,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      console.error('❌ Consensus API Error:', error);
      throw new Error('Ошибка получения консенсусного ответа. Попробуйте позже.');
    }
  }
}

export const novitaAPI = new NovitaAPIClient();
export { SYSTEM_PROMPTS };