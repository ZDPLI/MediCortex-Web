import { ChatSession, ChatMessage } from '@/types';

export class ChatService {
  private static readonly SESSIONS_KEY = 'medicortex_sessions';
  private static readonly MESSAGES_KEY = 'medicortex_messages';

  static createSession(userId: string): ChatSession {
    const session: ChatSession = {
      id: this.generateId(),
      userId,
      title: 'Новый диалог',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const sessions = this.getAllSessions();
    sessions.unshift(session);
    this.saveSessions(sessions);

    return session;
  }

  static getSessions(userId: string): ChatSession[] {
    const allSessions = this.getAllSessions();
    return allSessions
      .filter(session => session.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  static getAllSessions(): ChatSession[] {
    const sessionsStr = localStorage.getItem(this.SESSIONS_KEY);
    if (!sessionsStr) return [];

    try {
      return JSON.parse(sessionsStr);
    } catch {
      return [];
    }
  }

  static updateSession(sessionId: string, updates: Partial<ChatSession>): void {
    const sessions = this.getAllSessions();
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    
    if (sessionIndex !== -1) {
      sessions[sessionIndex] = {
        ...sessions[sessionIndex],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      this.saveSessions(sessions);
    }
  }

  static deleteSession(sessionId: string): void {
    const sessions = this.getAllSessions();
    const filteredSessions = sessions.filter(s => s.id !== sessionId);
    this.saveSessions(filteredSessions);

    // Also delete all messages for this session
    const messages = this.getAllMessages();
    const filteredMessages = messages.filter(m => m.sessionId !== sessionId);
    this.saveMessages(filteredMessages);
  }

  static addMessage(messageData: {
    sessionId: string;
    role: 'user' | 'assistant';
    content: string;
    filesAttached?: string[];
  }): ChatMessage {
    const message: ChatMessage = {
      id: this.generateId(),
      sessionId: messageData.sessionId,
      role: messageData.role,
      content: messageData.content,
      filesAttached: messageData.filesAttached,
      timestamp: new Date().toISOString()
    };

    const messages = this.getAllMessages();
    messages.push(message);
    this.saveMessages(messages);

    // Update session timestamp
    this.updateSession(messageData.sessionId, {});

    return message;
  }

  static updateMessage(messageId: string, updates: Partial<Omit<ChatMessage, 'id'>>): void {
    const messages = this.getAllMessages();
    const messageIndex = messages.findIndex(m => m.id === messageId);
    
    if (messageIndex !== -1) {
      messages[messageIndex] = { ...messages[messageIndex], ...updates };
      this.saveMessages(messages);
    }
  }

  static getMessage(messageId: string): ChatMessage | null {
    const messages = this.getAllMessages();
    return messages.find(m => m.id === messageId) || null;
  }

  static getMessages(sessionId: string): ChatMessage[] {
    const allMessages = this.getAllMessages();
    return allMessages
      .filter(message => message.sessionId === sessionId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  static getAllMessages(): ChatMessage[] {
    const messagesStr = localStorage.getItem(this.MESSAGES_KEY);
    if (!messagesStr) return [];

    try {
      return JSON.parse(messagesStr);
    } catch {
      return [];
    }
  }

  static clearMessages(sessionId: string): void {
    const messages = this.getAllMessages();
    const filteredMessages = messages.filter(m => m.sessionId !== sessionId);
    this.saveMessages(filteredMessages);
  }

  private static saveSessions(sessions: ChatSession[]): void {
    localStorage.setItem(this.SESSIONS_KEY, JSON.stringify(sessions));
  }

  private static saveMessages(messages: ChatMessage[]): void {
    localStorage.setItem(this.MESSAGES_KEY, JSON.stringify(messages));
  }

  private static generateId(): string {
    return 'id_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }
}