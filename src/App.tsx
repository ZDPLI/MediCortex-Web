import React, { useState, useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Stethoscope, LogOut, User, Settings, Crown } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ChatInterface from './components/ChatInterface';
import AdminPanel from './pages/AdminPanel';
import PublicOffer from './pages/PublicOffer';

type AppState = 'landing' | 'login' | 'register' | 'chat' | 'admin' | 'publicOffer' | 'taxIdentification';

function AppContent() {
  const { user, isAuthenticated, logout } = useAuth();
  const [currentView, setCurrentView] = useState<AppState>('landing');

  // Initialize view based on authentication state
  useEffect(() => {
    if (isAuthenticated && (currentView === 'login' || currentView === 'register')) {
      setCurrentView('chat');
    }
  }, [isAuthenticated]);

  const handleGetStarted = () => {
    setCurrentView('login');
  };

  const handleSwitchToRegister = () => {
    setCurrentView('register');
  };

  const handleSwitchToLogin = () => {
    setCurrentView('login');
  };

  const handleAuthSuccess = () => {
    setCurrentView('chat');
  };

  const handleLogout = () => {
    logout();
    setCurrentView('landing');
  };

  const getSubscriptionColor = (tier: string) => {
    switch (tier) {
      case 'premium': return 'bg-purple-100 text-purple-800';
      case 'plus': return 'bg-blue-100 text-blue-800';
      case 'admin': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (currentView === 'landing') {
    return (
      <Landing 
        onGetStarted={handleGetStarted}
        onNavigateToPublicOffer={() => setCurrentView('publicOffer')}
        onNavigateToTaxId={() => setCurrentView('taxIdentification')}
      />
    );
  }

  if (currentView === 'login') {
    return (
      <Login 
        onSwitchToRegister={handleSwitchToRegister}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (currentView === 'register') {
    return (
      <Register 
        onSwitchToLogin={handleSwitchToLogin}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (currentView === 'publicOffer') {
    return <PublicOffer onBack={() => setCurrentView('landing')} />;
  }

  if (currentView === 'taxIdentification') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50 p-6 text-center">
        <h1 className="text-4xl font-bold mb-4">ИНН</h1>
        <p className="text-lg">
          Ваш ИНН: [ваш ИНН здесь]. Пожалуйста, замените этот текст на ваш собственный.
        </p>
        <Button variant="outline" onClick={() => setCurrentView('landing')}>Назад</Button>
      </div>
    );
  }

  if (currentView === 'admin') {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header for admin */}
        <header className="bg-white border-b">
          <div className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-8 w-8 text-blue-600" />
              <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                MediCortex
              </span>
              <Badge className="ml-2 bg-red-100 text-red-800">Admin</Badge>
            </div>
            
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => setCurrentView('chat')}
              >
                К чату
              </Button>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {user?.fullName}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="h-4 w-4 mr-2" />
                    Выйти
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>
        
        <AdminPanel />
      </div>
    );
  }

  // Chat interface with header
  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <Stethoscope className="h-6 w-6 text-blue-600" />
          <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            MediCortex
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          {user && (
            <>
              <Badge className={getSubscriptionColor(user.subscriptionTier)}>
                {user.subscriptionTier === 'free' && 'Бесплатный'}
                {user.subscriptionTier === 'plus' && 'Плюс'}
                {user.subscriptionTier === 'premium' && 'Премиум'}
                {user.subscriptionTier === 'admin' && 'Администратор'}
              </Badge>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {user.fullName}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {user.subscriptionTier === 'admin' && (
                    <DropdownMenuItem onClick={() => setCurrentView('admin')}>
                      <Crown className="h-4 w-4 mr-2" />
                      Панель администратора
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="h-4 w-4 mr-2" />
                    Выйти
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </header>
      
      {/* Chat Interface */}
      <div className="flex-1 overflow-hidden">
        <ChatInterface />
      </div>
    </div>
  );
}

const App = () => (
  <AuthProvider>
    <TooltipProvider>
      <Toaster />
      <AppContent />
    </TooltipProvider>
  </AuthProvider>
);

export default App;