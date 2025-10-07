import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Stethoscope, Brain, Users, Shield, Zap, FileText } from 'lucide-react';
import { SUBSCRIPTION_TIERS } from '@/lib/subscription';

interface LandingProps {
  onGetStarted: () => void;
  onNavigateToPublicOffer?: () => void;
  onNavigateToTaxId?: () => void;
}

export default function Landing({ onGetStarted, onNavigateToPublicOffer, onNavigateToTaxId }: LandingProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              MediCortex
            </span>
          </div>
          <Button onClick={onGetStarted} className="bg-blue-600 hover:bg-blue-700">
            Начать работу
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center max-w-4xl">
          <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-100">
            🚀 Новое поколение медицинских ИИ-ассистентов
          </Badge>
          <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            MediCortex
          </h1>
          <p className="text-xl text-gray-600 mb-4">
            Профессиональный мультимодальный ИИ-ассистент для врачей
          </p>
          <p className="text-lg text-gray-500 mb-8 max-w-2xl mx-auto">
            Поддержка текста и изображений, анализ документов, множественные диалоги 
            и революционный режим консенсуса для максимально точных диагностических решений
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button size="lg" onClick={onGetStarted} className="bg-blue-600 hover:bg-blue-700">
              <Stethoscope className="mr-2 h-5 w-5" />
              Попробовать бесплатно
            </Button>
            <Button size="lg" variant="outline">
              <FileText className="mr-2 h-5 w-5" />
              Документация
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 bg-white/50">
        <div className="container mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold text-center mb-12">Ключевые возможности</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <Brain className="h-12 w-12 text-blue-600 mb-4" />
                <CardTitle>Мультимодальный анализ</CardTitle>
                <CardDescription>
                  Обработка текста, изображений, PDF, DOCX и других медицинских документов
                </CardDescription>
              </CardHeader>
            </Card>
            
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <Users className="h-12 w-12 text-indigo-600 mb-4" />
                <CardTitle>Режим консенсуса</CardTitle>
                <CardDescription>
                  Три независимых ИИ-агента анализируют случай и синтезируют единое заключение
                </CardDescription>
              </CardHeader>
            </Card>
            
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <Shield className="h-12 w-12 text-green-600 mb-4" />
                <CardTitle>Основано на EBM</CardTitle>
                <CardDescription>
                  Ответы базируются на доказательной медицине, клинических руководствах и исследованиях
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Models Section */}
      <section className="py-16 px-4">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-3xl font-bold mb-8">Три уровня ИИ-анализа</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="border-2 border-blue-200">
              <CardHeader>
                <Zap className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <CardTitle className="text-blue-600">Легкая модель</CardTitle>
                <CardDescription>Qwen2.5-VL-72B</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600">
                  Быстрый дифференциальный анализ, краткие гипотезы и важные красные флаги
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-2 border-indigo-200">
              <CardHeader>
                <Brain className="h-8 w-8 text-indigo-600 mx-auto mb-2" />
                <CardTitle className="text-indigo-600">Средняя модель</CardTitle>
                <CardDescription>ERNIE 4.5-VL</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600">
                  EBM-практик с клиническими рекомендациями, дозировками и планом ведения
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-2 border-purple-200">
              <CardHeader>
                <Shield className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <CardTitle className="text-purple-600">Тяжелая модель</CardTitle>
                <CardDescription>GLM-4.5V</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600">
                  Риск-оценка, редкие сценарии и критерии эскалации в сложных случаях
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 px-4 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="container mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold text-center mb-12">Тарифные планы</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {SUBSCRIPTION_TIERS.map((tier) => (
              <Card key={tier.name} className={`relative ${tier.popular ? 'border-2 border-blue-500 shadow-xl scale-105' : 'border shadow-lg'}`}>
                {tier.popular && (
                  <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-blue-500">
                    Популярный
                  </Badge>
                )}
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl">{tier.displayName}</CardTitle>
                  <CardDescription className="text-base">{tier.description}</CardDescription>
                  <div className="text-3xl font-bold text-blue-600 mt-4">{tier.price}</div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {tier.features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <Check className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className={`w-full mt-6 ${tier.popular ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                    variant={tier.popular ? 'default' : 'outline'}
                    onClick={onGetStarted}
                  >
                    {tier.name === 'free' ? 'Начать бесплатно' : 'Выбрать план'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
        <div className="container mx-auto text-center max-w-3xl">
          <h2 className="text-4xl font-bold mb-6">
            Готовы революционизировать свою медицинскую практику?
          </h2>
          <p className="text-xl mb-8 opacity-90">
            Присоединяйтесь к тысячам врачей, которые уже используют MediCortex для более точной диагностики
          </p>
          <Button size="lg" variant="secondary" onClick={onGetStarted} className="text-blue-600">
            <Stethoscope className="mr-2 h-5 w-5" />
            Начать работу прямо сейчас
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Stethoscope className="h-6 w-6" />
                <span className="text-xl font-bold">MediCortex</span>
              </div>
              <p className="text-gray-400">
                Профессиональный ИИ-ассистент для современной медицины
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Продукт</h3>
              <ul className="space-y-2 text-gray-400">
                <li>Возможности</li>
                <li>Тарифы</li>
                <li>Документация</li>
                <li>API</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Поддержка</h3>
              <ul className="space-y-2 text-gray-400">
                <li>Справочный центр</li>
                <li>Обучение</li>
                <li>Сообщество</li>
                <li>Контакты</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Правовая информация</h3>
              <ul className="space-y-2 text-gray-400">
                <li>
                  <button 
                    onClick={() => onNavigateToPublicOffer?.()}
                    className="hover:text-white transition-colors text-left"
                  >
                    Публичная оферта
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => onNavigateToTaxId?.()}
                    className="hover:text-white transition-colors text-left"
                  >
                    ИНН: 071091803792
                  </button>
                </li>
                <li>Политика конфиденциальности</li>
                <li>
                  <a href="mailto:zdpli@yandex.ru" className="hover:text-white transition-colors">
                    zdpli@yandex.ru
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
            <p>&copy; 2025 MediCortex. Все права защищены.</p>
            <p className="text-sm mt-2">
              Сервис не заменяет консультацию врача. При экстренных случаях звоните 103/112.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}