import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Users, MessageSquare, BarChart3, Settings, Search, Edit, Trash2, Crown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AuthService } from '@/lib/auth';
import { ChatService } from '@/lib/chat';
import { User, ChatSession, ChatMessage } from '@/types';
import { SUBSCRIPTION_TIERS } from '@/lib/subscription';

export default function AdminPanel() {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setUsers(AuthService.getAllUsers());
    setSessions(ChatService.getAllSessions());
    setMessages(ChatService.getAllMessages());
  };

  const filteredUsers = users.filter(u => 
    u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const updateUserSubscription = (userId: string, tier: 'free' | 'plus' | 'premium', expiresAt?: string) => {
    AuthService.updateUserSubscription(userId, tier, expiresAt);
    loadData();
  };

  const deleteUser = (userId: string) => {
    const updatedUsers = users.filter(u => u.id !== userId);
    localStorage.setItem('medicortex_users', JSON.stringify(updatedUsers));
    
    // Also delete user's sessions and messages
    const updatedSessions = sessions.filter(s => s.userId !== userId);
    localStorage.setItem('medicortex_sessions', JSON.stringify(updatedSessions));
    
    const sessionIds = sessions.filter(s => s.userId === userId).map(s => s.id);
    const updatedMessages = messages.filter(m => !sessionIds.includes(m.sessionId));
    localStorage.setItem('medicortex_messages', JSON.stringify(updatedMessages));
    
    loadData();
  };

  const getSubscriptionColor = (tier: string) => {
    switch (tier) {
      case 'premium': return 'bg-purple-100 text-purple-800';
      case 'plus': return 'bg-blue-100 text-blue-800';
      case 'admin': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getUserStats = (userId: string) => {
    const userSessions = sessions.filter(s => s.userId === userId);
    const userMessages = messages.filter(m => 
      userSessions.some(s => s.id === m.sessionId) && m.role === 'user'
    );
    
    return {
      sessions: userSessions.length,
      messages: userMessages.length,
      lastActivity: userSessions.length > 0 
        ? new Date(Math.max(...userSessions.map(s => new Date(s.updatedAt).getTime())))
        : null
    };
  };

  const getTotalStats = () => {
    const activeUsers = users.filter(u => {
      const stats = getUserStats(u.id);
      return stats.lastActivity && 
        (new Date().getTime() - stats.lastActivity.getTime()) < 30 * 24 * 60 * 60 * 1000; // 30 days
    }).length;

    const totalMessages = messages.filter(m => m.role === 'user').length;
    const totalSessions = sessions.length;

    return { activeUsers, totalMessages, totalSessions, totalUsers: users.length };
  };

  if (!user || user.subscriptionTier !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Alert className="max-w-md">
          <AlertDescription>
            У вас нет доступа к панели администратора. Обратитесь к администратору системы.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const stats = getTotalStats();

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Панель администратора</h1>
          <p className="text-gray-600">Управление пользователями и системой MediCortex</p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Всего пользователей</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">
                Активных: {stats.activeUsers}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Диалогов</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSessions}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Сообщений</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalMessages}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Премиум пользователей</CardTitle>
              <Crown className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {users.filter(u => u.subscriptionTier === 'premium' || u.subscriptionTier === 'plus').length}
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="users" className="space-y-6">
          <TabsList>
            <TabsTrigger value="users">Пользователи</TabsTrigger>
            <TabsTrigger value="sessions">Диалоги</TabsTrigger>
            <TabsTrigger value="settings">Настройки</TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Управление пользователями</CardTitle>
                    <CardDescription>
                      Просмотр и редактирование пользователей системы
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Поиск пользователей..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8 w-64"
                      />
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Пользователь</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Тариф</TableHead>
                      <TableHead>Активность</TableHead>
                      <TableHead>Статистика</TableHead>
                      <TableHead>Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map(user => {
                      const stats = getUserStats(user.id);
                      return (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{user.fullName}</div>
                              <div className="text-sm text-gray-500">
                                Регистрация: {new Date(user.createdAt).toLocaleDateString('ru-RU')}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Badge className={getSubscriptionColor(user.subscriptionTier)}>
                                {SUBSCRIPTION_TIERS.find(t => t.name === user.subscriptionTier)?.displayName || user.subscriptionTier}
                              </Badge>
                              {user.subscriptionExpiresAt && (
                                <div className="text-xs text-gray-500">
                                  До: {new Date(user.subscriptionExpiresAt).toLocaleDateString('ru-RU')}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {stats.lastActivity ? (
                              <div className="text-sm">
                                {stats.lastActivity.toLocaleDateString('ru-RU')}
                              </div>
                            ) : (
                              <span className="text-gray-400">Нет активности</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm space-y-1">
                              <div>Диалогов: {stats.sessions}</div>
                              <div>Сообщений: {stats.messages}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Select
                                value={user.subscriptionTier}
                                onValueChange={(value) => updateUserSubscription(
                                  user.id, 
                                  value as 'free' | 'plus' | 'premium',
                                  value !== 'free' ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() : undefined
                                )}
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="free">Бесплатный</SelectItem>
                                  <SelectItem value="plus">Плюс</SelectItem>
                                  <SelectItem value="premium">Премиум</SelectItem>
                                  {user.subscriptionTier === 'admin' && (
                                    <SelectItem value="admin">Админ</SelectItem>
                                  )}
                                </SelectContent>
                              </Select>
                              
                              {user.subscriptionTier !== 'admin' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => deleteUser(user.id)}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sessions">
            <Card>
              <CardHeader>
                <CardTitle>Диалоги пользователей</CardTitle>
                <CardDescription>
                  Просмотр активности диалогов в системе
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Диалог</TableHead>
                      <TableHead>Пользователь</TableHead>
                      <TableHead>Модель</TableHead>
                      <TableHead>Сообщений</TableHead>
                      <TableHead>Создан</TableHead>
                      <TableHead>Обновлен</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.slice(0, 50).map(session => {
                      const sessionUser = users.find(u => u.id === session.userId);
                      const messageCount = messages.filter(m => m.sessionId === session.id).length;
                      
                      return (
                        <TableRow key={session.id}>
                          <TableCell>
                            <div className="font-medium truncate max-w-48">
                              {session.title}
                            </div>
                          </TableCell>
                          <TableCell>
                            {sessionUser ? (
                              <div>
                                <div className="font-medium">{sessionUser.fullName}</div>
                                <div className="text-sm text-gray-500">{sessionUser.email}</div>
                              </div>
                            ) : (
                              <span className="text-gray-400">Пользователь удален</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {session.modelUsed ? (
                              <Badge variant="secondary" className="text-xs">
                                {session.modelUsed.split(' · ')[0]}
                              </Badge>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>
                          <TableCell>{messageCount}</TableCell>
                          <TableCell className="text-sm">
                            {new Date(session.createdAt).toLocaleDateString('ru-RU')}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(session.updatedAt).toLocaleDateString('ru-RU')}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings">
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Системные настройки</CardTitle>
                  <CardDescription>
                    Конфигурация системы MediCortex
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert>
                    <Settings className="h-4 w-4" />
                    <AlertDescription>
                      В данной демо-версии используется localStorage для хранения данных.
                      Для production развертывания рекомендуется использовать Supabase или другую базу данных.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium">Информация о системе:</h4>
                    <ul className="text-sm text-gray-600 space-y-1">
                      <li>• Версия: 1.0.0</li>
                      <li>• Хранилище: localStorage (демо-режим)</li>
                      <li>• API: Симуляция ответов моделей</li>
                      <li>• Аутентификация: Локальная (демо-режим)</li>
                    </ul>
                  </div>
                  
                  <div className="pt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        if (confirm('Вы уверены? Это действие удалит все данные!')) {
                          localStorage.clear();
                          window.location.reload();
                        }
                      }}
                      className="text-red-600 hover:text-red-700"
                    >
                      Очистить все данные (Сброс системы)
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}