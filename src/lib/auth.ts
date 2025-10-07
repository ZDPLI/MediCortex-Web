import { User } from '@/types';

export class AuthService {
  private static readonly USERS_KEY = 'medicortex_users';
  private static readonly CURRENT_USER_KEY = 'medicortex_current_user';

  // Hardcoded admin account
  private static readonly ADMIN_ACCOUNT = {
    email: 'admin@medicortex.ru',
    password: 'MediCortex2024!Admin',
    user: {
      id: 'admin_001',
      email: 'admin@medicortex.ru',
      password: 'MediCortex2024!Admin',
      fullName: 'Администратор Системы',
      subscriptionTier: 'admin' as const,
      createdAt: '2024-01-01T00:00:00.000Z',
      lastLoginAt: new Date().toISOString()
    }
  };

  static getAdminCredentials() {
    return {
      email: this.ADMIN_ACCOUNT.email,
      password: this.ADMIN_ACCOUNT.password
    };
  }

  static async login(email: string, password: string): Promise<User> {
    // Check for hardcoded admin account first
    if (email === this.ADMIN_ACCOUNT.email && password === this.ADMIN_ACCOUNT.password) {
      // Update last login time
      this.ADMIN_ACCOUNT.user.lastLoginAt = new Date().toISOString();
      
      // Store current user
      localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(this.ADMIN_ACCOUNT.user));
      
      return this.ADMIN_ACCOUNT.user;
    }

    // Check regular users
    const users = this.getAllUsers();
    const user = users.find(u => u.email === email);

    if (!user) {
      throw new Error('Пользователь не найден');
    }

    // Simple password check (in production, use proper hashing)
    if (user.password !== password) {
      throw new Error('Неверный пароль');
    }

    // Update last login
    user.lastLoginAt = new Date().toISOString();
    this.saveUsers(users);

    // Store current user
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(user));

    return user;
  }

  static async register(email: string, password: string, fullName: string): Promise<User> {
    const users = this.getAllUsers();
    
    // Prevent registration with admin email
    if (email === this.ADMIN_ACCOUNT.email) {
      throw new Error('Данный email зарезервирован для администратора');
    }
    
    // Check if user already exists
    if (users.some(u => u.email === email)) {
      throw new Error('Пользователь с таким email уже существует');
    }

    // Create new user
    const newUser: User = {
      id: this.generateId(),
      email,
      password, // In production, hash this
      fullName,
      subscriptionTier: 'free',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };

    users.push(newUser);
    this.saveUsers(users);

    // Store current user
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(newUser));

    return newUser;
  }

  static logout(): void {
    localStorage.removeItem(this.CURRENT_USER_KEY);
  }

  static getCurrentUser(): User | null {
    const userStr = localStorage.getItem(this.CURRENT_USER_KEY);
    if (!userStr) return null;

    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  static getAllUsers(): User[] {
    const usersStr = localStorage.getItem(this.USERS_KEY);
    if (!usersStr) {
      return [];
    }

    try {
      return JSON.parse(usersStr);
    } catch {
      return [];
    }
  }

  static updateUserSubscription(userId: string, tier: 'free' | 'plus' | 'premium' | 'admin', expiresAt?: string): void {
    // Don't allow modification of admin account
    if (userId === this.ADMIN_ACCOUNT.user.id) {
      return;
    }

    const users = this.getAllUsers();
    const userIndex = users.findIndex(u => u.id === userId);
    
    if (userIndex !== -1) {
      users[userIndex].subscriptionTier = tier;
      if (expiresAt) {
        users[userIndex].subscriptionExpiresAt = expiresAt;
      }
      this.saveUsers(users);

      // Update current user if it's the same user
      const currentUser = this.getCurrentUser();
      if (currentUser && currentUser.id === userId) {
        currentUser.subscriptionTier = tier;
        if (expiresAt) {
          currentUser.subscriptionExpiresAt = expiresAt;
        }
        localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(currentUser));
      }
    }
  }

  static hasAccess(requiredLevel: string): boolean {
    const user = this.getCurrentUser();
    if (!user) return false;

    const accessLevels = {
      'light': ['free', 'plus', 'premium', 'admin'],
      'medium': ['plus', 'premium', 'admin'],
      'heavy': ['premium', 'admin'],
      'consensus': ['premium', 'admin']
    };

    const allowedTiers = accessLevels[requiredLevel as keyof typeof accessLevels];
    return allowedTiers ? allowedTiers.includes(user.subscriptionTier) : false;
  }

  private static saveUsers(users: User[]): void {
    localStorage.setItem(this.USERS_KEY, JSON.stringify(users));
  }

  private static generateId(): string {
    return 'user_' + Math.random().toString(36).substr(2, 9);
  }
}