import { onAuthStateChanged, signOut } from 'firebase/auth';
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
  lockApp: () => void;
  toggleBiometricLock: (enable: boolean) => Promise<{ ok: boolean; message?: string }>;
  enableBiometricsForCurrentUser: (
    skipPrompt?: boolean
  ) => Promise<{ ok: boolean; message?: string }>;
  setEnableBiometricsAfterLogin: (enable: boolean) => void;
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
  lockApp: () => {},
  toggleBiometricLock: async () => ({ ok: false }),
  enableBiometricsForCurrentUser: async () => ({ ok: false }),
  setEnableBiometricsAfterLogin: () => {},
  signOutFromLock: async () => {},
  refreshCapabilities: async () => {},
});

export function BiometricProvider({ children }: { children: React.ReactNode }) {
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [capabilities, setCapabilities] =
    useState<BiometricCapabilities>(DEFAULT_CAPABILITIES);

  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active'
  );
  const authInProgressRef = useRef(false);
  // True once Firebase emits an unauthenticated state (user is on Login/Register).
  // If the very first emission already has a user, it is a cold launch / phone restart
  // restoring a persisted session, so biometric lock must engage immediately.
  const sawSignedOutRef = useRef(false);
  const previousUidRef = useRef<string | null>(auth.currentUser?.uid ?? null);
  const enableAfterLoginRef = useRef(false);

  const setEnableBiometricsAfterLogin = useCallback((enable: boolean) => {
    enableAfterLoginRef.current = enable;
  }, []);

  const refreshCapabilities = useCallback(async () => {
    const caps = await getBiometricCapabilities();
    setCapabilities(caps);
  }, []);

  useEffect(() => {
    let mounted = true;
    void getBiometricCapabilities().then((caps) => {
      if (mounted) {
        setCapabilities(caps);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const previousUid = previousUidRef.current;
      previousUidRef.current = nextUser?.uid ?? null;

      if (!nextUser) {
        sawSignedOutRef.current = true;
        setBiometricEnabledState(false);
        setIsLocked(false);
        return;
      }

      let enabled = await isBiometricEnabled(nextUser.uid);

      if (!enabled && enableAfterLoginRef.current && Platform.OS !== 'web') {
        enableAfterLoginRef.current = false;
        const caps = await getBiometricCapabilities();
        if (caps.isSupported) {
          await persistBiometricEnabled(nextUser.uid, true);
          enabled = true;
        }
      } else if (enableAfterLoginRef.current) {
        enableAfterLoginRef.current = false;
      }

      setBiometricEnabledState(enabled);

      const isColdSessionRestore =
        previousUid === null && !sawSignedOutRef.current;

      // Solicita biometría al abrir la app tras apagar el móvil o cerrarla por completo.
      if (enabled && Platform.OS !== 'web' && isColdSessionRestore) {
        setIsLocked(true);
      }

      sawSignedOutRef.current = false;
    });

    return unsubscribe;
  }, []);

  // Bloquear al volver desde segundo plano (background -> active) o tras apagar pantalla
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

  const lockApp = useCallback(() => {
    if (Platform.OS === 'web' || !auth.currentUser || !biometricEnabled) return;
    setIsLocked(true);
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

  const enableBiometricsForCurrentUser = useCallback(
    async (skipPrompt = false): Promise<{ ok: boolean; message?: string }> => {
      if (skipPrompt) {
        const current = auth.currentUser;
        if (!current || Platform.OS === 'web') return { ok: false };
        const caps = await getBiometricCapabilities();
        setCapabilities(caps);
        if (!caps.isSupported) return { ok: false };
        await persistBiometricEnabled(current.uid, true);
        setBiometricEnabledState(true);
        return { ok: true };
      }
      return toggleBiometricLock(true);
    },
    [toggleBiometricLock]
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
      lockApp,
      toggleBiometricLock,
      enableBiometricsForCurrentUser,
      setEnableBiometricsAfterLogin,
      signOutFromLock,
      refreshCapabilities,
    }),
    [
      biometricEnabled,
      isLocked,
      capabilities,
      isAuthenticating,
      unlockWithBiometrics,
      lockApp,
      toggleBiometricLock,
      enableBiometricsForCurrentUser,
      setEnableBiometricsAfterLogin,
      signOutFromLock,
      refreshCapabilities,
    ]
  );

  return <BiometricContext.Provider value={value}>{children}</BiometricContext.Provider>;
}

export function useBiometricLock(): BiometricContextValue {
  return useContext(BiometricContext);
}
