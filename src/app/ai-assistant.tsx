import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppColors, cardShadow, heroShadow } from '../constants/design';
import {
  askFinancialAssistant,
  BudgetUpdateSummary,
  restoreUserBudgets,
} from '../services/aiAssistantService';
import { auth } from '../services/firebaseConfig';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  budgetUpdate?: BudgetUpdateSummary;
  reverted?: boolean;
}

const SUGGESTIONS = [
  '¿Cuál es mi balance?',
  '¿Cómo puedo ahorrar más?',
  'Analiza mi presupuesto',
  'Crea mi presupuesto',
  '¿En qué gasto más?',
];

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createWelcomeMessage(user: User): Message {
  const name = user.displayName || user.email || 'Usuario';
  return {
    id: `welcome-${user.uid}`,
    sender: 'ai',
    text:
      `¡Hola ${name}! Soy tu asistente financiero virtual.\n\n` +
      'Solo tengo acceso a tus propios registros y presupuestos. Puedes preguntarme sobre tus gastos, pedir consejos para ahorrar o pedirme que cree o modifique tu presupuesto (ej. "Crea mi presupuesto" o "Pon Comida en 2500").',
    timestamp: formatCurrentTime(),
  };
}

export default function AIAssistantScreen() {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [messages, setMessages] = useState<Message[]>(() =>
    auth.currentUser ? [createWelcomeMessage(auth.currentUser)] : []
  );
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setMessages(user ? [createWelcomeMessage(user)] : []);
      setInputText('');
    });
    return unsubscribe;
  }, []);

  const handleSend = async (textToSend?: string) => {
    if (!currentUser || isProcessing) return;

    const text = (textToSend ?? inputText).trim();
    if (!text) return;

    const userMsg: Message = {
      id: `${Date.now()}-user`,
      sender: 'user',
      text,
      timestamp: formatCurrentTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) {
      setInputText('');
    }
    setIsProcessing(true);

    try {
      const reply = await askFinancialAssistant(text);
      const aiMsg: Message = {
        id: `${Date.now()}-ai`,
        sender: 'ai',
        text: reply.text,
        timestamp: formatCurrentTime(),
        budgetUpdate: reply.budgetUpdate,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error: any) {
      console.error('Error en asistente financiero:', error);
      const errorMsg: Message = {
        id: `${Date.now()}-err`,
        sender: 'ai',
        text:
          error?.message ||
          'No pude consultar tus datos financieros en este momento. Verifica tu conexión e inténtalo de nuevo.',
        timestamp: formatCurrentTime(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUndoBudget = async (messageId: string, previous: Record<string, number>) => {
    if (!currentUser || isProcessing) return;

    try {
      setIsProcessing(true);
      await restoreUserBudgets(previous);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reverted: true } : m))
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-undo`,
          sender: 'ai',
          text: '↩️ Se restauraron los límites anteriores en la sección Presupuesto.',
          timestamp: formatCurrentTime(),
        },
      ]);
    } catch {
      Alert.alert('Error', 'No se pudieron restaurar los presupuestos anteriores.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentUser) {
    return (
      <ResponsiveScreen backgroundColor={AppColors.background}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={20} color={AppColors.text} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <View style={styles.aiBadge}>
              <Ionicons name="sparkles" size={16} color={AppColors.primary} />
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>Asistente IA</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.authEmptyContainer}>
          <View style={styles.lockIconBox}>
            <Ionicons name="lock-closed-outline" size={34} color={AppColors.primary} />
          </View>
          <Text style={styles.authEmptyTitle}>Inicia sesión para continuar</Text>
          <Text style={styles.authEmptyText}>
            Por privacidad, el asistente financiero solo puede acceder a los datos de la cuenta autenticada.
          </Text>
          <TouchableOpacity
            style={styles.loginRedirectButton}
            onPress={() => router.replace('/auth/login' as any)}
          >
            <Text style={styles.loginRedirectText}>Ir a iniciar sesión</Text>
          </TouchableOpacity>
        </View>
      </ResponsiveScreen>
    );
  }

  return (
    <ResponsiveScreen backgroundColor={AppColors.background} keyboardAvoiding>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={AppColors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <View style={styles.aiBadge}>
            <Ionicons name="sparkles" size={16} color={AppColors.primary} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>Asistente Financiero</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>En línea · Datos privados</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.budgetShortcut}
          onPress={() => router.push('/tabs/budget' as any)}
        >
          <Ionicons name="pie-chart-outline" size={19} color={AppColors.primary} />
        </TouchableOpacity>
      </View>

      {/* Indicador de aislamiento por usuario */}
      <View style={styles.privacyBanner}>
        <Ionicons name="shield-checkmark" size={13} color={AppColors.primary} />
        <Text style={styles.privacyText} numberOfLines={1}>
          Cuenta activa: {currentUser.email || currentUser.displayName}
        </Text>
      </View>

      {/* Mensajes del Chat */}
      <FlatList
        ref={flatListRef}
        style={styles.chatList}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.chatContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const isAI = item.sender === 'ai';
          const canUndo =
            !!item.budgetUpdate &&
            !item.reverted &&
            Object.keys(item.budgetUpdate.previous).length > 0;

          return (
            <View
              style={[
                styles.messageBubble,
                isAI ? styles.aiBubble : styles.userBubble,
              ]}
            >
              <Text style={isAI ? styles.aiText : styles.userText}>{item.text}</Text>

              {isAI && item.budgetUpdate && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.actionButtonPrimary}
                    onPress={() => router.push('/tabs/budget' as any)}
                  >
                    <Ionicons name="pie-chart-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.actionButtonPrimaryText}>Ver Presupuesto</Text>
                  </TouchableOpacity>

                  {canUndo && (
                    <TouchableOpacity
                      style={styles.actionButtonSecondary}
                      onPress={() =>
                        handleUndoBudget(item.id, item.budgetUpdate!.previous)
                      }
                    >
                      <Text style={styles.actionButtonSecondaryText}>Deshacer</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <Text style={[styles.timestamp, isAI ? styles.aiTimestamp : styles.userTimestamp]}>
                {item.timestamp}
              </Text>
            </View>
          );
        }}
      />

      {isProcessing && (
        <View style={styles.typingIndicator}>
          <ActivityIndicator size="small" color={AppColors.primary} />
          <Text style={styles.typingText}>Consultando tus datos...</Text>
        </View>
      )}

      {/* Sugerencias Rápidas */}
      <View style={styles.suggestionsContainer}>
        <FlatList
          horizontal
          data={SUGGESTIONS}
          keyExtractor={(item, index) => index.toString()}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.suggestionChip}
              onPress={() => handleSend(item)}
              disabled={isProcessing}
            >
              <Text style={styles.suggestionText}>{item}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Campo de Entrada de Texto */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Pregunta o pide un presupuesto..."
          placeholderTextColor={AppColors.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => handleSend()}
          returnKeyType="send"
          multiline
          editable={!isProcessing}
        />
        <TouchableOpacity
          style={[styles.sendButton, isProcessing && styles.sendButtonDisabled]}
          onPress={() => handleSend()}
          disabled={isProcessing}
        >
          <Ionicons name="send" size={17} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: AppColors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    marginHorizontal: 10,
    gap: 8,
  },
  aiBadge: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: AppColors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: AppColors.text,
  },
  headerSubtitle: {
    fontSize: 11,
    color: AppColors.income,
    fontWeight: '600',
  },
  budgetShortcut: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: AppColors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 16,
    backgroundColor: AppColors.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: '#E6E0FF',
  },
  privacyText: {
    fontSize: 11,
    color: AppColors.primary,
    fontWeight: '600',
    flexShrink: 1,
  },
  chatList: {
    flex: 1,
  },
  chatContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  messageBubble: {
    maxWidth: '85%',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: AppColors.surface,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: AppColors.border,
    ...cardShadow,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: AppColors.primary,
    borderBottomRightRadius: 6,
  },
  aiText: {
    fontSize: 14,
    color: AppColors.text,
    lineHeight: 20,
  },
  userText: {
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  actionButtonPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  actionButtonPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionButtonSecondary: {
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  actionButtonSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.text,
  },
  timestamp: {
    fontSize: 10,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  aiTimestamp: {
    color: AppColors.textMuted,
  },
  userTimestamp: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  typingText: {
    fontSize: 12,
    color: AppColors.textSecondary,
    fontWeight: '500',
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
    flexGrow: 0,
  },
  suggestionChip: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  suggestionText: {
    fontSize: 12,
    color: AppColors.primary,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    backgroundColor: AppColors.surface,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: AppColors.text,
    marginRight: 10,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AppColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...heroShadow,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  authEmptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  lockIconBox: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: AppColors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authEmptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: AppColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  authEmptyText: {
    fontSize: 14,
    color: AppColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  loginRedirectButton: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
  },
  loginRedirectText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
