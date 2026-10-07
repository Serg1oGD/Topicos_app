import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

const INITIAL_MESSAGES: Message[] = [
  {
    id: '1',
    sender: 'ai',
    text: '¡Hola! Soy tu asistente financiero impulsado por IA. ¿En qué te puedo ayudar hoy?',
    timestamp: '10:00 AM',
  },
  {
    id: '2',
    sender: 'user',
    text: '¿Cuánto he gastado este mes en transporte?',
    timestamp: '10:01 AM',
  },
  {
    id: '3',
    sender: 'ai',
    text: 'En septiembre has gastado $1,040.00 en transporte (Uber y servicio público), lo cual representa un 20% de tus gastos totales.',
    timestamp: '10:01 AM',
  },
];

const SUGGESTIONS = [
  '¿Cómo puedo ahorrar más?',
  'Analiza mi presupuesto',
  '¿En qué gasto más?',
];

export default function AIAssistantScreen() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');

  const handleSend = (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: text,
      timestamp: '10:02 AM',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    // Respuesta simulada de la IA
    setTimeout(() => {
      const aiReply: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: 'He procesado tu consulta. Basado en tus registros, te sugiero revisar tus gastos en entretenimiento para optimizar tu meta de ahorro mensual.',
        timestamp: '10:02 AM',
      };
      setMessages((prev) => [...prev, aiReply]);
    }, 1000);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Ionicons name="sparkles" size={18} color="#5E42E2" style={{ marginRight: 6 }} />
          <Text style={styles.headerTitle}>Asistente IA</Text>
        </View>
        <View style={{ width: 32 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Mensajes del Chat */}
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chatContainer}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isAI = item.sender === 'ai';
            return (
              <View
                style={[
                  styles.messageBubble,
                  isAI ? styles.aiBubble : styles.userBubble,
                ]}
              >
                <Text style={isAI ? styles.aiText : styles.userText}>
                  {item.text}
                </Text>
                <Text style={[styles.timestamp, isAI ? styles.aiTimestamp : styles.userTimestamp]}>
                  {item.timestamp}
                </Text>
              </View>
            );
          }}
        />

        {/* Sugerencias Rápidas */}
        <View style={styles.suggestionsContainer}>
          <FlatList
            horizontal
            data={SUGGESTIONS}
            keyExtractor={(item, index) => index.toString()}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.suggestionChip}
                onPress={() => handleSend(item)}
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
            placeholder="Pregunta sobre tus finanzas..."
            placeholderTextColor="#B0B0B7"
            value={inputText}
            onChangeText={setInputText}
          />
          <TouchableOpacity style={styles.sendButton} onPress={() => handleSend()}>
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  chatContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  messageBubble: {
    maxWidth: '80%',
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
  timestamp: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  aiTimestamp: {
    color: '#8E8E93',
  },
  userTimestamp: {
    color: '#E0D9FA',
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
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
});