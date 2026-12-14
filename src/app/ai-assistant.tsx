import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { BrandLogo } from '../components/BrandLogo';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow, heroShadow } from '../constants/design';
import { useAppTheme } from '../context/ThemeContext';
import {
  askFinancialAssistant,
  AssistantConversationState,
  AssistantQuickAction,
  BudgetUpdateSummary,
  createGoalFromAssistant,
  GoalCreationSuggestion,
  restoreUserBudgets,
  undoGoalFromAssistant,
} from '../services/aiAssistantService';
import { auth } from '../services/firebaseConfig';
import {
  openStorePriceSearch,
  ProductPriceResult,
} from '../services/productPriceService';
import { SavingsGoal } from '../services/savingsGoalsService';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  budgetUpdate?: BudgetUpdateSummary;
  createdGoal?: SavingsGoal;
  goalSuggestion?: GoalCreationSuggestion;
  navigateToGoals?: boolean;
  navigateToAnalysis?: boolean;
  webSearchQuery?: string;
  priceResults?: ProductPriceResult[];
  quickReplies?: AssistantQuickAction[];
  reverted?: boolean;
  goalCreatedFromSuggestion?: boolean;
}

const SUGGESTIONS = [
  'Busca el precio de una freidora de aire',
  'Analiza mis gastos',
  '¿En qué me conviene invertir?',
  '¿Cómo manejo mi bankroll en apuestas?',
  'Busca el precio de Bitcoin',
  '¿Puedo comprar el iPhone 18 Pro Max con el dinero que tengo?',
  'Crea mi presupuesto',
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
      `¡Hola ${name}! Soy **ControlFin IA**, tu asesor financiero personal 👋\n\n` +
      'Podemos platicar de forma natural sobre tus finanzas. Pídeme cosas como **buscar el precio por nombre** de cualquier producto o cripto/acción, **analizar tus gastos**, planear **inversiones** (CETES, ETFs) o calcular tu bankroll y momios en **apuestas**.',
    timestamp: formatCurrentTime(),
    quickReplies: [
      { label: 'Analiza mis gastos', prompt: 'Analiza mis gastos' },
      { label: 'Buscar precio', prompt: 'Busca el precio de unos AirPods Pro' },
      { label: 'Inversiones', prompt: '¿En qué me conviene invertir mi dinero?' },
      { label: 'Apuestas y bankroll', prompt: '¿Cómo manejo mi bankroll en apuestas?' },
    ],
  };
}

function renderFormattedText(text: string, baseStyle: StyleProp<TextStyle>) {
  const segments = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <Text style={baseStyle}>
      {segments.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <Text key={idx} style={{ fontWeight: '800' }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <Text key={idx} style={{ fontStyle: 'italic' }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </Text>
  );
}

export default function AIAssistantScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ prompt?: string }>();
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [messages, setMessages] = useState<Message[]>(() =>
    auth.currentUser ? [createWelcomeMessage(auth.currentUser)] : []
  );
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversationState, setConversationState] = useState<
    AssistantConversationState | undefined
  >(undefined);
  const flatListRef = useRef<FlatList<Message>>(null);
  const handledInitialPromptRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setMessages(user ? [createWelcomeMessage(user)] : []);
      setConversationState(undefined);
      setInputText('');
    });
    return unsubscribe;
  }, []);

  const handleSend = useCallback(
    async (textToSend?: string) => {
      const activeUser = auth.currentUser;
      if (!activeUser || isProcessing) return;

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
        const reply = await askFinancialAssistant(text, conversationState);
        setConversationState(reply.conversationState);
        const aiMsg: Message = {
          id: `${Date.now()}-ai`,
          sender: 'ai',
          text: reply.text,
          timestamp: formatCurrentTime(),
          budgetUpdate: reply.budgetUpdate,
          createdGoal: reply.createdGoal,
          goalSuggestion: reply.goalSuggestion,
          navigateToGoals: reply.navigateToGoals,
          navigateToAnalysis: reply.navigateToAnalysis,
          webSearchQuery: reply.webSearchQuery,
          priceResults: reply.priceResults,
          quickReplies: reply.quickReplies,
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
    },
    [conversationState, inputText, isProcessing]
  );

  useEffect(() => {
    const initialPrompt =
      typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (
      initialPrompt &&
      currentUser &&
      handledInitialPromptRef.current !== initialPrompt
    ) {
      handledInitialPromptRef.current = initialPrompt;
      void handleSend(initialPrompt);
    }
  }, [params.prompt, currentUser, handleSend]);

  const handleUndoBudget = async (
    messageId: string,
    previous: Record<string, number>
  ) => {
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

  const handleCreateSuggestedGoal = async (
    messageId: string,
    suggestion: GoalCreationSuggestion
  ) => {
    if (!currentUser || isProcessing) return;

    try {
      setIsProcessing(true);
      const goal = await createGoalFromAssistant(suggestion);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, goalCreatedFromSuggestion: true, createdGoal: goal }
            : m
        )
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-goal-ok`,
          sender: 'ai',
          text: `🎯 Meta **"${goal.name}"** creada por $${goal.targetAmount.toLocaleString(
            'es-MX',
            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
          )}. Ya puedes abonarle desde la sección **Metas y Ahorros**.`,
          createdGoal: goal,
          navigateToGoals: true,
          timestamp: formatCurrentTime(),
        },
      ]);
    } catch {
      Alert.alert('Error', 'No se pudo crear la meta de ahorro.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUndoCreatedGoal = async (messageId: string, goalId: string) => {
    if (!currentUser || isProcessing) return;

    try {
      setIsProcessing(true);
      await undoGoalFromAssistant(goalId);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reverted: true } : m))
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-goal-undo`,
          sender: 'ai',
          text: '↩️ Se eliminó la meta recién creada.',
          timestamp: formatCurrentTime(),
        },
      ]);
    } catch {
      Alert.alert('Error', 'No se pudo deshacer la creación de la meta.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentUser) {
    return (
      <ResponsiveScreen backgroundColor={colors.background}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <BrandLogo variant="assistant" size={32} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              Asistente IA
            </Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.authEmptyContainer}>
          <View style={styles.lockIconBox}>
            <Ionicons name="lock-closed-outline" size={34} color={colors.primary} />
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
    <ResponsiveScreen backgroundColor={colors.background} keyboardAvoiding>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <BrandLogo variant="assistant" size={34} showGlow />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              ControlFin IA
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              Precios, gastos, apuestas e inversiones
            </Text>
          </View>
        </View>
        <View style={styles.headerShortcuts}>
          <TouchableOpacity
            style={styles.budgetShortcut}
            onPress={() => router.push('/tabs/stats' as any)}
          >
            <Ionicons name="analytics-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.budgetShortcut}
            onPress={() => router.push('/goals' as any)}
          >
            <Ionicons name="flag-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.budgetShortcut}
            onPress={() => router.push('/tabs/budget' as any)}
          >
            <Ionicons name="pie-chart-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Indicador de aislamiento por usuario */}
      <View style={styles.privacyBanner}>
        <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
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
          const canUndoBudget =
            !!item.budgetUpdate &&
            !item.reverted &&
            Object.keys(item.budgetUpdate.previous).length > 0;
          const canCreateSuggestedGoal =
            !!item.goalSuggestion && !item.goalCreatedFromSuggestion;
          const canUndoGoal = !!item.createdGoal && !item.reverted;

          return (
            <View
              style={[
                styles.messageBubble,
                isAI ? styles.aiBubble : styles.userBubble,
              ]}
            >
              {renderFormattedText(item.text, isAI ? styles.aiText : styles.userText)}

              {/* Acciones de presupuesto */}
              {isAI && item.budgetUpdate && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.actionButtonPrimary}
                    onPress={() => router.push('/tabs/budget' as any)}
                  >
                    <Ionicons name="pie-chart-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.actionButtonPrimaryText}>Ver Presupuesto</Text>
                  </TouchableOpacity>

                  {canUndoBudget && (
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

              {/* Tarjetas de precios encontrados por nombre */}
              {isAI && item.priceResults && item.priceResults.length > 0 && (
                <View style={styles.priceListWrap}>
                  {item.priceResults.slice(0, 4).map((p, idx) => {
                    const sourceText =
                      p.source === 'live'
                        ? 'En vivo'
                        : p.source === 'custom'
                          ? 'Guardado'
                          : 'Referencia';
                    return (
                      <View key={`${p.displayName}-${idx}`} style={styles.priceCard}>
                        <View style={styles.priceCardTop}>
                          <Text style={styles.priceCardTitle} numberOfLines={1}>
                            {p.displayName}
                          </Text>
                          <View style={styles.priceSourceBadge}>
                            <Text style={styles.priceSourceText}>{sourceText}</Text>
                          </View>
                        </View>
                        <View style={styles.priceCardBottom}>
                          <View>
                            <Text style={styles.priceAmount}>
                              ${p.estimatedMxn.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </Text>
                            {p.maxMxn > p.minMxn && (
                              <Text style={styles.priceRange}>
                                Rango: ${p.minMxn.toLocaleString('es-MX')} – ${p.maxMxn.toLocaleString('es-MX')}
                              </Text>
                            )}
                          </View>
                          {p.assetType !== 'crypto' && p.assetType !== 'fx' && (
                            <TouchableOpacity
                              style={styles.priceGoalChip}
                              disabled={isProcessing}
                              onPress={() =>
                                handleSend(`Crea una meta para ${p.displayName} de ${p.estimatedMxn}`)
                              }
                            >
                              <Ionicons name="flag-outline" size={12} color={colors.primary} />
                              <Text style={styles.priceGoalChipText}>Meta</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Acciones de metas, análisis y búsqueda de precios en tiendas */}
              {isAI &&
                (canCreateSuggestedGoal ||
                  item.createdGoal ||
                  item.navigateToGoals ||
                  item.navigateToAnalysis ||
                  item.webSearchQuery) && (
                  <View style={styles.actionRow}>
                    {canCreateSuggestedGoal && (
                      <TouchableOpacity
                        style={styles.actionButtonPrimary}
                        disabled={isProcessing}
                        onPress={() =>
                          handleCreateSuggestedGoal(item.id, item.goalSuggestion!)
                        }
                      >
                        <Ionicons name="flag-outline" size={14} color="#FFFFFF" />
                        <Text style={styles.actionButtonPrimaryText}>
                          Crear meta: {item.goalSuggestion!.name}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {item.navigateToAnalysis && (
                      <TouchableOpacity
                        style={styles.actionButtonPrimary}
                        onPress={() => router.push('/tabs/stats' as any)}
                      >
                        <Ionicons name="analytics-outline" size={14} color="#FFFFFF" />
                        <Text style={styles.actionButtonPrimaryText}>Ver Análisis de Gastos</Text>
                      </TouchableOpacity>
                    )}

                    {item.webSearchQuery && (
                      <>
                        <TouchableOpacity
                          style={styles.actionButtonSecondary}
                          onPress={() =>
                            void openStorePriceSearch(item.webSearchQuery!, 'google')
                          }
                        >
                          <Text style={styles.actionButtonSecondaryText}>Google Shopping</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButtonSecondary}
                          onPress={() =>
                            void openStorePriceSearch(item.webSearchQuery!, 'mercadolibre')
                          }
                        >
                          <Text style={styles.actionButtonSecondaryText}>Mercado Libre</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButtonSecondary}
                          onPress={() =>
                            void openStorePriceSearch(item.webSearchQuery!, 'amazon')
                          }
                        >
                          <Text style={styles.actionButtonSecondaryText}>Amazon MX</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    {(item.navigateToGoals || item.createdGoal) && (
                      <TouchableOpacity
                        style={styles.actionButtonSecondary}
                        onPress={() => router.push('/goals' as any)}
                      >
                        <Text style={styles.actionButtonSecondaryText}>Ver Metas</Text>
                      </TouchableOpacity>
                    )}

                    {canUndoGoal && (
                      <TouchableOpacity
                        style={styles.actionButtonSecondary}
                        disabled={isProcessing}
                        onPress={() =>
                          handleUndoCreatedGoal(item.id, item.createdGoal!.id)
                        }
                      >
                        <Text style={styles.actionButtonSecondaryText}>Deshacer</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

              {/* Respuestas rápidas contextuales */}
              {isAI && item.quickReplies && item.quickReplies.length > 0 && (
                <View style={styles.actionRow}>
                  {item.quickReplies.map((qr) => (
                    <TouchableOpacity
                      key={qr.label}
                      style={styles.quickReplyChip}
                      disabled={isProcessing}
                      onPress={() => handleSend(qr.prompt)}
                    >
                      <Text style={styles.quickReplyText}>{qr.label}</Text>
                    </TouchableOpacity>
                  ))}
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
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.typingText}>Analizando tus finanzas...</Text>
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
          placeholder="Pregunta sobre gastos, precios, inversiones o apuestas..."
          placeholderTextColor={colors.textMuted}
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

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitleContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      marginHorizontal: 8,
      gap: 8,
    },
    aiBadge: {
      width: 32,
      height: 32,
      borderRadius: 11,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    headerSubtitle: {
      fontSize: 11,
      color: colors.income,
      fontWeight: '600',
    },
    headerShortcuts: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    budgetShortcut: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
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
      backgroundColor: colors.primarySoft,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    privacyText: {
      fontSize: 11,
      color: colors.primary,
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
      maxWidth: '88%',
      borderRadius: 20,
      padding: 14,
      marginBottom: 12,
    },
    aiBubble: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surface,
      borderBottomLeftRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    userBubble: {
      alignSelf: 'flex-end',
      backgroundColor: colors.primary,
      borderBottomRightRadius: 6,
    },
    aiText: {
      fontSize: 14,
      color: colors.text,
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
      backgroundColor: colors.primary,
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
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
    },
    actionButtonSecondaryText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    quickReplyChip: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 12,
    },
    quickReplyText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    timestamp: {
      fontSize: 10,
      marginTop: 6,
      alignSelf: 'flex-end',
    },
    aiTimestamp: {
      color: colors.textMuted,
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
      color: colors.textSecondary,
      fontWeight: '500',
    },
    suggestionsContainer: {
      paddingHorizontal: 16,
      marginBottom: 10,
      flexGrow: 0,
    },
    suggestionChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 8,
      marginRight: 8,
    },
    suggestionText: {
      fontSize: 12,
      color: colors.primary,
      fontWeight: '600',
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: 42,
      maxHeight: 100,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 21,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
      marginRight: 10,
    },
    sendButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.primary,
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
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    authEmptyTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      marginTop: 16,
      marginBottom: 8,
    },
    authEmptyText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 20,
    },
    loginRedirectButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 22,
      paddingVertical: 13,
      borderRadius: 14,
    },
    loginRedirectText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    priceListWrap: {
      marginTop: 10,
      gap: 8,
    },
    priceCard: {
      backgroundColor: colors.background,
      borderRadius: 14,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    priceCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 4,
    },
    priceCardTitle: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    priceSourceBadge: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 8,
    },
    priceSourceText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
    },
    priceCardBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    priceAmount: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.income,
    },
    priceRange: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 1,
    },
    priceGoalChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 10,
    },
    priceGoalChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
  });
