import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import {
  authenticateWithBiometrics,
  BiometricCapabilities,
  getBiometricCapabilities,
  isBiometricEnabled,
  setBiometricEnabled as persistBiometricEnabled,
} from '../services/biometricAuthService';
import { auth } from '../services/firebaseConfig';

interface BiometricContextValue {
  biometricEnabled: boolean;
  isLocked: boolean;
  capabilities: BiometricCapabilities;
  isAuthenticating: boolean;
  unlockWithBiometrics: () => Promise<boolean>;
  toggleBiometricLock: (enable: boolean) => Promise<{ ok: boolean; message?: string }>;
  signOutFromLock: () => Promise<void>;
  refreshCapabilities: () => Promise<void>;
}

const DEFAULT_CAPABILITIES: BiometricCapabilities = {
  isSupported: false,
  hasHardware: false,
  isEnrolled: false,
  label: 'Biometría',
};

const BiometricContext = createContext<BiometricContextValue>({
  biometricEnabled: false,
  isLocked: false,
  capabilities: DEFAULT_CAPABILITIES,
  isAuthenticating: false,
  unlockWithBiometrics: async () => false,
  toggleBiometricLock: async () => ({ ok: false }),
  signOutFromLock: async () => {},
  refreshCapabilities: async () => {},
});

export function BiometricProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [capabilities, setCapabilities] =
    useState<BiometricCapabilities>(DEFAULT_CAPABILITIES);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const authInProgressRef = useRef(false);
  const hasJustLoggedInRef = useRef(false);

  const refreshCapabilities = useCallback(async () => {
    const caps = await getBiometricCapabilities();
    setCapabilities(caps);
  }, []);

  useEffect(() => {
    void refreshCapabilities();
  }, [refreshCapabilities]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const previousUid = user?.uid ?? null;
      setUser(nextUser);

      if (!nextUser) {
        setBiometricEnabledState(false);
        setIsLocked(false);
        hasJustLoggedInRef.current = false;
        return;
      }

      const enabled = await isBiometricEnabled(nextUser.uid);
      setBiometricEnabledState(enabled);

      // Si el usuario ya tenía sesión al abrir la app (no acaba de loguearse desde null en esta sesión), bloquear
      if (enabled && previousUid === null && !hasJustLoggedInRef.current && Platform.OS !== 'web') {
        setIsLocked(false);
      }
      hasJustLoggedInRef.current = true;
    });

    return unsubscribe;
  }, [user?.uid]);

  // Cargar preferencia inicial si ya hay usuario autenticado al montar
  useEffect(() => {
    let mounted = true;
    (async () => {
      const current = auth.currentUser;
      if (!current) return;
      const enabled = await isBiometricEnabled(current.uid);
      if (mounted && enabled && Platform.OS !== 'web') {
        setBiometricEnabledState(true);
        setIsLocked(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Bloquear al volver desde segundo plano (background -> active)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (
        prevState === 'background' &&
        nextState === 'active' &&
        biometricEnabled &&
        auth.currentUser &&
        !authInProgressRef.current
      ) {
        setIsLocked(true);
      }
    });

    return () => subscription.remove();
  }, [biometricEnabled]);

  const unlockWithBiometrics = useCallback(async () => {
    if (authInProgressRef.current) return false;
    authInProgressRef.current = true;
    setIsAuthenticating(true);
    try {
      const result = await authenticateWithBiometrics(
        `Desbloquea ControlFin con ${capabilities.label}`
      );
      if (result.success) {
        setIsLocked(false);
        return true;
      }
      return false;
    } finally {
      setIsAuthenticating(false);
      setTimeout(() => {
        authInProgressRef.current = false;
      }, 300);
    }
  }, [capabilities.label]);

  const toggleBiometricLock = useCallback(
    async (enable: boolean): Promise<{ ok: boolean; message?: string }> => {
      const current = auth.currentUser;
      if (!current) {
        return { ok: false, message: 'Inicia sesión para configurar la biometría.' };
      }

      if (Platform.OS === 'web') {
        return {
          ok: false,
          message: 'La autenticación biométrica solo está disponible en iOS y Android.',
        };
      }

      const caps = await getBiometricCapabilities();
      setCapabilities(caps);

      if (enable) {
        if (!caps.hasHardware) {
          return {
            ok: false,
            message: 'Tu dispositivo no cuenta con lector biométrico compatible.',
          };
        }
        if (!caps.isEnrolled) {
          return {
            ok: false,
            message:
              'Configura primero tu huella digital o Face ID en los ajustes del teléfono.',
          };
        }

        authInProgressRef.current = true;
        setIsAuthenticating(true);
        try {
          const authRes = await authenticateWithBiometrics(
            `Confirma tu ${caps.label} para activar el bloqueo`
          );
          if (!authRes.success) {
            return {
              ok: false,
              message: authRes.error || 'No se completó la verificación biométrica.',
            };
          }
        } finally {
          setIsAuthenticating(false);
          setTimeout(() => {
            authInProgressRef.current = false;
          }, 300);
        }
      }

      await persistBiometricEnabled(current.uid, enable);
      setBiometricEnabledState(enable);
      if (!enable) {
        setIsLocked(false);
      }

      return { ok: true };
    },
    []
  );

  const signOutFromLock = useCallback(async () => {
    setIsLocked(false);
    await signOut(auth);
  }, []);

  const value = useMemo(
    () => ({
      biometricEnabled,
      isLocked,
      capabilities,
      isAuthenticating,
      unlockWithBiometrics,
      toggleBiometricLock,
      signOutFromLock,
      refreshCapabilities,
    }),
    [
      biometricEnabled,
      isLocked,
      capabilities,
      isAuthenticating,
      unlockWithBiometrics,
      toggleBiometricLock,
      signOutFromLock,
      refreshCapabilities,
    ]
  );

  return <BiometricContext.Provider value={value}>{children}</BiometricContext.Provider>;
}

export function useBiometricLock(): BiometricContextValue {
  return useContext(BiometricContext);
}
