import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Send,
  Bot,
  User,
  Trash2,
  Upload,
  FileText,
  Settings,
  Brain,
  Zap,
  Target,
  RotateCcw,
  Edit,
  MoreVertical,
  CreditCard,
  Paperclip,
  X,
  Image,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ChatService } from "@/lib/chat";
import { novitaAPI, MODELS } from "@/lib/api";
import type { ChatSession, ChatMessage } from "@/types";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import FileUpload, { UploadedFile } from "./FileUpload";
import { toast } from "sonner";

export default function ChatInterface() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<UploadedFile[]>([]);
  const [currentModel, setCurrentModel] = useState<
    "light" | "medium" | "heavy"
  >("medium");
  const [isConsensusMode, setIsConsensusMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [showBilling, setShowBilling] = useState(false);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load sessions on mount
  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user]);

  // Load messages when active session changes
  useEffect(() => {
    if (activeSession) {
      const sessionMessages = ChatService.getMessages(activeSession.id);
      setMessages(sessionMessages);
    }
  }, [activeSession]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadSessions = () => {
    if (!user) return;
    const userSessions = ChatService.getSessions(user.id);
    setSessions(userSessions);

    if (userSessions.length > 0 && !activeSession) {
      setActiveSession(userSessions[0]);
    } else if (userSessions.length === 0) {
      createNewSession();
    }
  };

  const createNewSession = () => {
    if (!user) return;
    const newSession = ChatService.createSession(user.id);
    setSessions((prev) => [newSession, ...prev]);
    setActiveSession(newSession);
    setMessages([]);
  };

  const deleteSession = (sessionId: string) => {
    ChatService.deleteSession(sessionId);
    loadSessions();
    if (activeSession?.id === sessionId) {
      setActiveSession(null);
      setMessages([]);
    }
  };

  const clearChatHistory = () => {
    if (!activeSession) return;
    ChatService.clearMessages(activeSession.id);
    setMessages([]);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || !activeSession || isLoading) return;

    const userMessage = inputValue.trim();
    setInputValue("");
    setIsLoading(true);

    // Add user message
    ChatService.addMessage({
      sessionId: activeSession.id,
      role: "user",
      content: userMessage,
      filesAttached:
        attachedFiles.length > 0 ? attachedFiles.map((f) => f.name) : undefined,
    });

    setAttachedFiles([]);
    setShowFileUpload(false);

    // Create a temporary assistant message for streaming
    const tempMessage = ChatService.addMessage({
      sessionId: activeSession.id,
      role: "assistant",
      content: "",
    });

    // Update messages immediately
    setMessages(ChatService.getMessages(activeSession.id));

    try {
      // Get conversation history for context
      const conversationHistory = messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

      if (isConsensusMode && user?.subscriptionTier === "premium") {
        console.log("🤝 Starting consensus mode");

        // Show initial progress
        ChatService.updateMessage(tempMessage.id, {
          content: `# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС

## 🔄 Подготовка...
Инициализация работы с тремя моделями и арбитром...`,
        });
        setMessages(ChatService.getMessages(activeSession.id));

        // Prepare attached files for API
        const apiFiles = attachedFiles.map((f) => ({
          name: f.name,
          type: f.type,
          content: f.content,
        }));

        const consensusResult = await novitaAPI.getConsensusResponse(
          userMessage,
          conversationHistory,
          (step: string) => {
            ChatService.updateMessage(tempMessage.id, {
              content: `# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС\n\n## 🔄 ${step}\nОбработка в реальном времени...`,
            });
            setMessages(ChatService.getMessages(activeSession.id));
          },
          (token: string) => {
            const currentContent =
              ChatService.getMessage(tempMessage.id)?.content || "";
            if (currentContent.includes("## 📋 КОНСЕНСУСНОЕ ЗАКЛЮЧЕНИЕ")) {
              ChatService.updateMessage(tempMessage.id, {
                content: currentContent + token,
              });
            }
            setMessages(ChatService.getMessages(activeSession.id));
          },
          apiFiles.length > 0 ? apiFiles : undefined
        );

        const finalContent = `# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС

## 🟢 ${consensusResult.lightResponse.model}
${consensusResult.lightResponse.response}

## 🟡 ${consensusResult.mediumResponse.model}
${consensusResult.mediumResponse.response}

## 🔴 ${consensusResult.heavyResponse.model}
${consensusResult.heavyResponse.response}

---

## 📋 КОНСЕНСУСНОЕ ЗАКЛЮЧЕНИЕ (${consensusResult.consensusResponse.model})
${consensusResult.consensusResponse.response}`;

        ChatService.updateMessage(tempMessage.id, { content: finalContent });
      } else {
        console.log(`🔄 Starting single model response: ${currentModel}`);

        const apiFiles = attachedFiles.map((f) => ({
          name: f.name,
          type: f.type,
          content: f.content,
        }));

        await novitaAPI.getSingleModelResponse(
          currentModel,
          userMessage,
          conversationHistory,
          (token: string) => {
            const currentContent =
              ChatService.getMessage(tempMessage.id)?.content || "";
            ChatService.updateMessage(tempMessage.id, {
              content: currentContent + token,
            });
            setMessages(ChatService.getMessages(activeSession.id));
          },
          apiFiles.length > 0 ? apiFiles : undefined
        );
      }

      // Update session title if it's the first message
      if (messages.length === 0) {
        ChatService.updateSession(activeSession.id, {
          title:
            userMessage.slice(0, 50) + (userMessage.length > 50 ? "..." : ""),
        });
      }
    } catch (error) {
      console.error("❌ Error sending message:", error);
      ChatService.updateMessage(tempMessage.id, {
        content: `❌ **Ошибка:** ${
          error instanceof Error
            ? error.message
            : "Произошла неизвестная ошибка. Попробуйте позже."
        }`,
      });
    } finally {
      setIsLoading(false);
      if (activeSession) {
        setMessages(ChatService.getMessages(activeSession.id));
      }
      loadSessions();
    }
  };

  const regenerateResponse = async (messageId: string) => {
    if (!activeSession || isLoading) return;

    const message = ChatService.getMessage(messageId);
    if (!message || message.role !== "assistant") return;

    const allMessages = ChatService.getMessages(activeSession.id);
    const messageIndex = allMessages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) return;

    let userMessage = "";
    for (let i = messageIndex - 1; i >= 0; i--) {
      if (allMessages[i].role === "user") {
        userMessage = allMessages[i].content;
        break;
      }
    }

    if (!userMessage) return;

    setIsLoading(true);

    const conversationHistory = allMessages
      .slice(0, messageIndex)
      .map((msg) => ({ role: msg.role, content: msg.content }));

    try {
      if (isConsensusMode && user?.subscriptionTier === "premium") {
        ChatService.updateMessage(messageId, {
          content:
            "# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС\n\n## 🔄 Регенерация...\nПовторное получение ответов от всех моделей...",
        });
        setMessages(ChatService.getMessages(activeSession.id));

        const consensusResult = await novitaAPI.getConsensusResponse(
          userMessage,
          conversationHistory,
          (step: string) => {
            ChatService.updateMessage(messageId, {
              content: `# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС\n\n## 🔄 ${step}\nОбработка...`,
            });
            setMessages(ChatService.getMessages(activeSession.id));
          }
        );

        const finalContent = `# 🤖 МЕДИЦИНСКИЙ КОНСЕНСУС

## 🟢 ${consensusResult.lightResponse.model}
${consensusResult.lightResponse.response}

## 🟡 ${consensusResult.mediumResponse.model}
${consensusResult.mediumResponse.response}

## 🔴 ${consensusResult.heavyResponse.model}
${consensusResult.heavyResponse.response}

---

## 📋 КОНСЕНСУСНОЕ ЗАКЛЮЧЕНИЕ (${consensusResult.consensusResponse.model})
${consensusResult.consensusResponse.response}`;

        ChatService.updateMessage(messageId, { content: finalContent });
      } else {
        ChatService.updateMessage(messageId, {
          content: "🔄 Регенерация ответа...",
        });
        setMessages(ChatService.getMessages(activeSession.id));

        await novitaAPI.getSingleModelResponse(
          currentModel,
          userMessage,
          conversationHistory,
          (token: string) => {
            const currentContent =
              ChatService.getMessage(messageId)?.content || "";
            if (currentContent === "🔄 Регенерация ответа...") {
              ChatService.updateMessage(messageId, { content: token });
            } else {
              ChatService.updateMessage(messageId, {
                content: currentContent + token,
              });
            }
            setMessages(ChatService.getMessages(activeSession.id));
          }
        );
      }
    } catch (error) {
      console.error("❌ Error regenerating response:", error);
      ChatService.updateMessage(messageId, {
        content: `❌ **Ошибка регенерации:** ${
          error instanceof Error
            ? error.message
            : "Произошла неизвестная ошибка."
        }`,
      });
    } finally {
      setIsLoading(false);
      setMessages(ChatService.getMessages(activeSession.id));
    }
  };

  const startEditMessage = (messageId: string, content: string) => {
    setEditingMessageId(messageId);
    setEditingContent(content);
  };

  const saveEditedMessage = () => {
    if (!editingMessageId) return;

    ChatService.updateMessage(editingMessageId, { content: editingContent });
    setMessages(ChatService.getMessages(activeSession.id));
    setEditingMessageId(null);
    setEditingContent("");
  };

  const cancelEditMessage = () => {
    setEditingMessageId(null);
    setEditingContent("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const BillingPlaceholder = () => (
    <Card className="m-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Интеграция с российскими платёжными системами
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Button variant="outline" className="h-16 flex flex-col gap-2">
            <div className="font-semibold">ЮMoney</div>
            <div className="text-xs text-muted-foreground">Яндекс.Деньги</div>
          </Button>
          <Button variant="outline" className="h-16 flex flex-col gap-2">
            <div className="font-semibold">QIWI</div>
            <div className="text-xs text-muted-foreground">Киви кошелёк</div>
          </Button>
          <Button variant="outline" className="h-16 flex flex-col gap-2">
            <div className="font-semibold">Сбербанк</div>
            <div className="text-xs text-muted-foreground">СберПэй</div>
          </Button>
          <Button variant="outline" className="h-16 flex flex-col gap-2">
            <div className="font-semibold">Tinkoff</div>
            <div className="text-xs text-muted-foreground">Тинькофф Пэй</div>
          </Button>
        </div>
        <Separator />
        <div className="text-sm text-muted-foreground">
          <div className="font-medium mb-2">Готовые интеграции:</div>
          <ul className="space-y-1 text-xs">
            <li>• Робокасса - универсальная платёжная система</li>
            <li>• CloudPayments - приём карт и электронных денег</li>
            <li>• PayMaster - работа с российскими банками</li>
            <li>• UnitPay - комплексные платёжные решения</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="flex h-full bg-gray-50">
      {/* Sidebar */}
      <div className="w-80 bg-white border-r flex flex-col">
        <div className="p-4 border-b">
          <div className="space-y-2 mb-4">
            <Button
              onClick={createNewSession}
              className="w-full justify-start gap-2"
            >
              <Settings className="h-4 w-4" />
              Новый диалог
            </Button>
            <Button
              onClick={clearChatHistory}
              variant="outline"
              className="w-full justify-start gap-2"
              disabled={!activeSession || messages.length === 0}
            >
              <Trash2 className="h-4 w-4" />
              Очистить историю
            </Button>
            <Button
              onClick={() => setShowBilling(!showBilling)}
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <CreditCard className="h-4 w-4" />
              Платёжные системы
            </Button>
          </div>

          {showBilling && <BillingPlaceholder />}

          <div className="space-y-2">
            <div className="text-sm font-medium">Модель:</div>
            <Select
              value={isConsensusMode ? "consensus" : currentModel}
              onValueChange={(value) => {
                if (value === "consensus") {
                  setIsConsensusMode(true);
                } else {
                  setIsConsensusMode(false);
                  setCurrentModel(value as "light" | "medium" | "heavy");
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-green-500" />
                    {MODELS.light.displayName}
                  </div>
                </SelectItem>
                <SelectItem value="medium">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-yellow-500" />
                    {MODELS.medium.displayName}
                  </div>
                </SelectItem>
                <SelectItem
                  value="heavy"
                  disabled={user?.subscriptionTier === "free"}
                >
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-red-500" />
                    {MODELS.heavy.displayName}{" "}
                    {user?.subscriptionTier === "free" && "(Premium)"}
                  </div>
                </SelectItem>
                <SelectItem
                  value="consensus"
                  disabled={user?.subscriptionTier === "free"}
                >
                  <div className="flex items-center gap-2">
                    <Settings className="h-4 w-4 text-purple-500" />
                    🤝 Консенсус · 3 модели + арбитр{" "}
                    {user?.subscriptionTier === "free" && "(Premium)"}
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isConsensusMode && (
            <div className="mt-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <div className="text-sm text-purple-800 font-medium mb-1">
                🤝 Режим консенсуса активен
              </div>
              <div className="text-xs text-purple-600">
                Три модели (Light, Medium, Heavy) дают независимые ответы,
                которые анализирует арбитр GPT-OSS-120B
              </div>
            </div>
          )}
        </div>

        {/* Sessions list */}
        <ScrollArea className="flex-1 p-2">
          <div className="space-y-1">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`p-3 rounded-lg cursor-pointer transition-colors group ${
                  activeSession?.id === session.id
                    ? "bg-blue-100 border-blue-300"
                    : "hover:bg-gray-100 border-transparent"
                } border`}
                onClick={() => setActiveSession(session)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      {session.title}
                    </div>
                    <div className="text-xs text-gray-500">
                      {new Date(session.updatedAt).toLocaleDateString("ru-RU")}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSession(session.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-4xl mx-auto space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex group ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-4 ${
                    message.role === "user"
                      ? "bg-blue-600 text-white ml-12"
                      : "bg-white border shadow-sm mr-12"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                        message.role === "user" ? "bg-blue-500" : "bg-gray-100"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="h-4 w-4 text-white" />
                      ) : (
                        <Bot className="h-4 w-4 text-gray-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {editingMessageId === message.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full p-2 border rounded-md resize-none text-black"
                            rows={4}
                          />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={saveEditedMessage}>
                              Сохранить
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={cancelEditMessage}
                            >
                              Отмена
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="prose prose-sm max-w-none">
                          {message.content &&
                          typeof message.content === "string" &&
                          message.content.trim() ? (
                            <div className="prose prose-sm max-w-none whitespace-pre-wrap">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {message.content}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <div className="text-gray-500 italic">
                              {message.content || "Загрузка..."}
                            </div>
                          )}
                        </div>
                      )}
                      {message.filesAttached &&
                        message.filesAttached.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {message.filesAttached.map((fileName, index) => (
                              <div
                                key={index}
                                className="flex items-center gap-1 p-1 bg-gray-100 rounded text-xs"
                              >
                                <FileText className="h-3 w-3" />
                                <span className="truncate max-w-[100px]">
                                  {fileName}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      <div className="flex items-center justify-between mt-2">
                        <div className="text-xs opacity-70">
                          {new Date(message.timestamp).toLocaleTimeString(
                            "ru-RU"
                          )}
                        </div>
                        {message.role === "assistant" && (
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => regenerateResponse(message.id)}
                              disabled={isLoading}
                              className="h-6 px-2"
                              title="Регенерировать ответ"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                startEditMessage(message.id, message.content)
                              }
                              className="h-6 px-2"
                              title="Редактировать сообщение"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        {message.role === "user" && (
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                startEditMessage(message.id, message.content)
                              }
                              className="h-6 px-2"
                              title="Редактировать сообщение"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input area */}
        <div className="border-t bg-white p-4">
          <div className="max-w-4xl mx-auto space-y-3">
            {/* File Upload Section */}
            {showFileUpload && (
              <div className="border rounded-lg p-3 bg-gray-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    Прикрепить файлы
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowFileUpload(false)}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <FileUpload
                  files={attachedFiles}
                  onFilesChange={setAttachedFiles}
                  maxFiles={3}
                />
              </div>
            )}

            {/* Attached Files Preview */}
            {attachedFiles.length > 0 && !showFileUpload && (
              <div className="flex flex-wrap gap-2 p-2 bg-blue-50 rounded-lg">
                <span className="text-xs text-blue-700 font-medium">
                  Прикреплено файлов: {attachedFiles.length}
                </span>
                {attachedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-1 text-xs bg-white px-2 py-1 rounded"
                  >
                    {file.preview ? (
                      <img
                        src={file.preview}
                        alt={file.name}
                        className="h-4 w-4 object-cover rounded"
                      />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                    <span className="truncate max-w-[80px]">{file.name}</span>
                    <button
                      onClick={() =>
                        setAttachedFiles((files) =>
                          files.filter((f) => f.id !== file.id)
                        )
                      }
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFileUpload(true)}
                  className="h-6 text-xs"
                >
                  Добавить ещё
                </Button>
              </div>
            )}

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={
                    isConsensusMode
                      ? "Задайте медицинский вопрос для анализа тремя моделями..."
                      : "Опишите симптомы пациента или задайте медицинский вопрос..."
                  }
                  className="resize-none"
                  disabled={isLoading}
                />
              </div>
              <Button
                onClick={() => setShowFileUpload(!showFileUpload)}
                size="icon"
                variant="outline"
                disabled={isLoading}
                className="flex-shrink-0"
                title="Прикрепить файлы"
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              <Button
                onClick={handleSendMessage}
                size="icon"
                className="bg-blue-600 hover:bg-blue-700 flex-shrink-0"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
