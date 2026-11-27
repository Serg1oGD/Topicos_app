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
    } catch (error) {
      Alert.alert('Error', 'No se pudieron restaurar los presupuestos anteriores.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentUser) {
    return (
      <ResponsiveScreen backgroundColor="#FFFFFF">
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Ionicons name="sparkles" size={18} color="#5E42E2" style={{ marginRight: 6 }} />
            <Text style={styles.headerTitle} numberOfLines={1}>Asistente IA</Text>
          </View>
          <View style={{ width: 32 }} />
        </View>

        <View style={styles.authEmptyContainer}>
          <Ionicons name="lock-closed-outline" size={48} color="#5E42E2" />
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
    <ResponsiveScreen backgroundColor="#FFFFFF" keyboardAvoiding>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Ionicons name="sparkles" size={18} color="#5E42E2" style={{ marginRight: 6 }} />
          <Text style={styles.headerTitle} numberOfLines={1}>Asistente Financiero</Text>
        </View>
        <TouchableOpacity
          style={styles.budgetShortcut}
          onPress={() => router.push('/tabs/budget' as any)}
        >
          <Ionicons name="pie-chart-outline" size={20} color="#5E42E2" />
        </TouchableOpacity>
      </View>

      {/* Indicador de aislamiento por usuario */}
      <View style={styles.privacyBanner}>
        <Ionicons name="shield-checkmark-outline" size={14} color="#5E42E2" />
        <Text style={styles.privacyText} numberOfLines={1}>
          Conectado solo a la cuenta: {currentUser.email || currentUser.displayName}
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
          <ActivityIndicator size="small" color="#5E42E2" />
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
          placeholderTextColor="#B0B0B7"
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
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  backButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    marginHorizontal: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
    flexShrink: 1,
  },
  budgetShortcut: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#5E42E215',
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
    backgroundColor: '#F6F4FF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8FF',
  },
  privacyText: {
    fontSize: 12,
    color: '#5E42E2',
    fontWeight: '500',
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
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#F2F2F7',
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#5E42E2',
    borderBottomRightRadius: 4,
  },
  aiText: {
    fontSize: 14,
    color: '#1C1C1E',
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
    backgroundColor: '#5E42E2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  actionButtonPrimaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  actionButtonSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D1D6',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  actionButtonSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3A3A3C',
  },
  timestamp: {
    fontSize: 10,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  aiTimestamp: {
    color: '#8E8E93',
  },
  userTimestamp: {
    color: '#E0D9FA',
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
    color: '#8E8E93',
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
    flexGrow: 0,
  },
  suggestionChip: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  suggestionText: {
    fontSize: 12,
    color: '#5E42E2',
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1C1C1E',
    marginRight: 10,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#5E42E2',
    justifyContent: 'center',
    alignItems: 'center',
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
  authEmptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginTop: 14,
    marginBottom: 8,
  },
  authEmptyText: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  loginRedirectButton: {
    backgroundColor: '#5E42E2',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  loginRedirectText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
