export interface SubscriptionTier {
  name: 'free' | 'plus' | 'premium' | 'admin';
  displayName: string;
  description: string;
  price: string;
  features: string[];
  popular?: boolean;
}

export const SUBSCRIPTION_TIERS: SubscriptionTier[] = [
  {
    name: 'free',
    displayName: 'Бесплатный',
    description: 'Базовые возможности для ознакомления',
    price: '0 ₽/мес',
    features: [
      'Доступ к легкой модели (Qwen2.5-VL-72B)',
      'До 10 запросов в день',
      'Базовый анализ симптомов',
      'Текстовые консультации',
      'Поддержка по email'
    ]
  },
  {
    name: 'plus',
    displayName: 'Плюс',
    description: 'Расширенные возможности для практикующих врачей',
    price: '2 990 ₽/мес',
    popular: true,
    features: [
      'Доступ к легкой и средней моделям',
      'До 100 запросов в день',
      'EBM-рекомендации и дозировки',
      'Анализ изображений и документов',
      'Клинические руководства',
      'Приоритетная поддержка'
    ]
  },
  {
    name: 'premium',
    displayName: 'Премиум',
    description: 'Полный функционал с консенсус-режимом',
    price: '5 990 ₽/мес',
    features: [
      'Доступ ко всем моделям',
      'Неограниченные запросы',
      'Консенсус-режим (3 агента)',
      'Риск-анализ и редкие сценарии',
      'Критерии эскалации',
      'API доступ',
      'Персональная поддержка 24/7',
      'Экспорт истории диалогов'
    ]
  }
];

export function getSubscriptionTier(name: string): SubscriptionTier | undefined {
  return SUBSCRIPTION_TIERS.find(tier => tier.name === name);
}

export function hasFeatureAccess(userTier: string, feature: string): boolean {
  const tier = getSubscriptionTier(userTier);
  return tier ? tier.features.includes(feature) : false;
}