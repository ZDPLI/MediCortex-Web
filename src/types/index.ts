export interface User {
  id: string;
  email: string;
  password?: string;
  fullName: string;
  subscriptionTier: 'free' | 'plus' | 'premium' | 'admin';
  createdAt: string;
  lastLoginAt: string;
  subscriptionExpiresAt?: string;
  pricing: {
    free: 0; // Free tier price
    plus: 9.99; // Plus tier price in USD
    premium: 19.99; // Premium tier price in USD
  };
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  filesAttached?: string[];
}

export interface ApiResponse {
  response: string;
  model: string;
  timestamp: string;
}