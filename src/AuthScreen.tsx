import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Animated,
  Easing,
  TouchableOpacity,
  Dimensions,
  Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useStore, getActivePalette, GenderOption, calculateAgeFromBirthDate } from './store';
import { useShallow } from 'zustand/react/shallow';
import {
  apiLogin,
  apiRegister,
  apiSendRegisterCode,
  apiCheckNickname,
  apiForgotPassword,
  apiResetPassword,
  getServerUrl,
  setServerUrl,
  checkServerHealth,
} from './api';
import EvolveLogo from './EvolveLogo';
import { HAS_NATIVE_DATE_PICKER, formatBirthDate, useBirthDatePicker } from './components';
import { pullUserDataFromDatabase } from './syncService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function getPaletteColorWithAlpha(hexColor: string, alpha: number): string {
  if (!hexColor || !hexColor.startsWith('#')) return hexColor || 'rgba(255, 107, 0, 0.2)';
  let cleanHex = hexColor.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map(c => c + c).join('');
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function AuthScreen() {
  const { activePaletteId, customPalettes, deletedPaletteIds, setAuth, setUserProfile } = useStore(useShallow((s) => ({ activePaletteId: s.activePaletteId, customPalettes: s.customPalettes, deletedPaletteIds: s.deletedPaletteIds, setAuth: s.setAuth, setUserProfile: s.setUserProfile })));
  const palette = getActivePalette({ activePaletteId, customPalettes, deletedPaletteIds });

  // ==========================================================
  // ESTADO Y ANIMACIÓN DEL INTRO SPLASH INICIAL SUAVE Y ELEGANTE
  // ==========================================================
  const [showIntroSplash, setShowIntroSplash] = useState(true);
  const splashOpacityAnim = useRef(new Animated.Value(1)).current;
  const splashScaleAnim = useRef(new Animated.Value(1)).current;
  const logoScaleAnim = useRef(new Animated.Value(0.82)).current;
  const logoOpacityAnim = useRef(new Animated.Value(0)).current;
  const logoAuraAnim = useRef(new Animated.Value(0)).current;
  const sloganFadeAnim = useRef(new Animated.Value(0)).current;
  const sloganTranslateAnim = useRef(new Animated.Value(12)).current;

  // Animación del formulario principal
  const formEntryOpacity = useRef(new Animated.Value(0)).current;
  const formEntryTranslateY = useRef(new Animated.Value(24)).current;

  const finishSplash = () => {
    Animated.parallel([
      Animated.timing(splashOpacityAnim, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      Animated.timing(splashScaleAnim, {
        toValue: 1.05,
        duration: 380,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      Animated.timing(formEntryOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      Animated.timing(formEntryTranslateY, {
        toValue: 0,
        duration: 420,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowIntroSplash(false);
    });
  };

  useEffect(() => {
    // 1. Entrada fluida del Logo con aura y escala elástica
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacityAnim, {
          toValue: 1,
          duration: 500,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
        Animated.spring(logoScaleAnim, {
          toValue: 1,
          friction: 6.5,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(logoAuraAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]),
      // 2. Aparición del Slogan
      Animated.parallel([
        Animated.timing(sloganFadeAnim, {
          toValue: 1,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(sloganTranslateAnim, {
          toValue: 0,
          duration: 380,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
      ]),
      // 3. Pausa breve y suave (~450ms) antes de la transición
      Animated.delay(450),
    ]).start(() => {
      finishSplash();
    });
  }, []);

  // ==========================================================
  // ESTADOS DEL FORMULARIO DE AUTENTICACIÓN
  // ==========================================================
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Verificación en tiempo real de Nickname como ID único en Registro
  const [nickStatus, setNickStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    message: string;
    offline?: boolean;
  }>({ checking: false, available: null, message: '' });

  // Campos obligatorios de perfil atlético para registro
  const [gender, setGender] = useState<GenderOption>('Masculino');
  const [height, setHeight] = useState('175');
  const [birthDate, setBirthDate] = useState('2000-05-14');
  const calculatedAge = useMemo(() => calculateAgeFromBirthDate(birthDate), [birthDate]);
  const birthPicker = useBirthDatePicker(birthDate, setBirthDate);

  // Estados para Recuperación de Contraseña Funcional
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<1 | 2>(1);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [receivedCodeHint, setReceivedCodeHint] = useState<string | null>(null);

  // Estados para Verificación con Código al Registrarse
  const [registerVerifyModalOpen, setRegisterVerifyModalOpen] = useState(false);
  const [registerVerifyCode, setRegisterVerifyCode] = useState('');
  const [registerVerifyLoading, setRegisterVerifyLoading] = useState(false);
  const [registerCodeHint, setRegisterCodeHint] = useState<string | null>(null);

  // Modal para configurar URL del servidor
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [inputServerUrl, setInputServerUrl] = useState(getServerUrl());
  const [testingServer, setTestingServer] = useState(false);

  // Animación para el cambio fluido entre Login y Registro
  const modeFadeAnim = useRef(new Animated.Value(1)).current;
  const modeTranslateAnim = useRef(new Animated.Value(0)).current;
  const [segmentedWidth, setSegmentedWidth] = useState(0);
  const modePillAnim = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<any>(null);

  // Animaciones de Fondo Temático Gym & Anime
  const floatOrb1 = useRef(new Animated.Value(0)).current;
  const floatOrb2 = useRef(new Animated.Value(0)).current;
  const floatOrb3 = useRef(new Animated.Value(0)).current;
  const auraPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const l1 = Animated.loop(
      Animated.sequence([
        Animated.timing(floatOrb1, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(floatOrb1, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const l2 = Animated.loop(
      Animated.sequence([
        Animated.timing(floatOrb2, { toValue: 1, duration: 5800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(floatOrb2, { toValue: 0, duration: 5800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    const l3 = Animated.loop(
      Animated.sequence([
        Animated.timing(floatOrb3, { toValue: 1, duration: 5000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(floatOrb3, { toValue: 0, duration: 5000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const lAura = Animated.loop(
      Animated.sequence([
        Animated.timing(auraPulse, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(auraPulse, { toValue: 0, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );

    l1.start();
    l2.start();
    l3.start();
    lAura.start();

    return () => {
      l1.stop();
      l2.stop();
      l3.stop();
      lAura.stop();
    };
  }, []);

  // Verificación reactiva con debounce de Nickname en formulario de registro
  useEffect(() => {
    if (mode !== 'register') return;
    const clean = nickname.trim().replace('@', '');
    if (!clean) {
      setNickStatus({ checking: false, available: null, message: '' });
      return;
    }
    if (clean.length < 3) {
      setNickStatus({ checking: false, available: false, message: 'El apodo debe tener al menos 3 caracteres.' });
      return;
    }

    setNickStatus((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      const res = await apiCheckNickname(clean);
      if (res.offline) {
        // Sin respuesta del servidor: no sabemos si está libre, no decir "en uso".
        setNickStatus({
          checking: false,
          available: null,
          message: 'No se pudo verificar el apodo: sin conexión con el servidor.',
          offline: true,
        });
        return;
      }
      setNickStatus({
        checking: false,
        available: res.available,
        message: res.available ? `✓ @${clean} está disponible` : (res.message || res.error || `✕ @${clean} ya está en uso`),
      });
    }, 380);

    return () => clearTimeout(timer);
  }, [nickname, mode]);

  const handleSwitchMode = (nextMode: 'login' | 'register') => {
    if (nextMode === mode) return;
    Animated.spring(modePillAnim, {
      toValue: nextMode === 'login' ? 0 : 1,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();

    Animated.parallel([
      Animated.timing(modeFadeAnim, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(modeTranslateAnim, {
        toValue: nextMode === 'register' ? -8 : 8,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setMode(nextMode);
      modeTranslateAnim.setValue(nextMode === 'register' ? 8 : -8);
      Animated.parallel([
        Animated.timing(modeFadeAnim, {
          toValue: 1,
          duration: 200,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
        Animated.timing(modeTranslateAnim, {
          toValue: 0,
          duration: 200,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const handleSubmit = async () => {
    const cleanIdentifier = email.trim();
    if (!cleanIdentifier || !password) {
      Alert.alert(
        'Campos requeridos',
        mode === 'login'
          ? 'Por favor ingresa tu correo o nickname y contraseña.'
          : 'Por favor ingresa tu correo y contraseña.'
      );
      return;
    }

    const cleanEmail = cleanIdentifier.toLowerCase();

    if (mode === 'login') {
      setLoading(true);
      try {
        const res = await apiLogin({ email: cleanEmail, password });
        setAuth(res.token, res.user);
        pullUserDataFromDatabase().catch(() => {});
      } catch (err: any) {
        Alert.alert(
          'Error de Autenticación',
          err.message || 'No fue posible conectar con el servidor. Verifica que esté activo.',
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // ==========================================================
    // MODO REGISTRO: VALIDACIÓN COMPLETA Y SOLICITUD DE CÓDIGO
    // ==========================================================
    if (!name.trim()) {
      Alert.alert('Nombre requerido', 'Por favor ingresa tu nombre completo.');
      return;
    }
    const cleanNick = nickname.trim().replace('@', '');
    if (!cleanNick || cleanNick.length < 3) {
      Alert.alert('Apodo requerido', 'Por favor define un apodo o nickname de al menos 3 caracteres.');
      return;
    }
    if (nickStatus.available === false) {
      Alert.alert('Apodo no disponible', 'El apodo ingresado ya está en uso. Por favor elige uno diferente.');
      return;
    }
    if (!height.trim() || isNaN(parseFloat(height)) || parseFloat(height) < 80 || parseFloat(height) > 260) {
      Alert.alert('Altura inválida', 'Por favor ingresa tu altura en centímetros (ej. 175).');
      return;
    }
    if (!birthDate.trim() || birthDate.split('-').length !== 3) {
      Alert.alert('Fecha de nacimiento requerida', 'Por favor ingresa tu fecha de nacimiento en formato AAAA-MM-DD.');
      return;
    }
    if (calculatedAge < 10 || calculatedAge > 115) {
      Alert.alert('Fecha inválida', 'Por favor ingresa una fecha de nacimiento válida.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Contraseñas no coinciden', 'La confirmación de la contraseña no coincide.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Contraseña corta', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      // 1. Validar correo único y solicitar código de autenticación
      const res = await apiSendRegisterCode({
        email: cleanEmail,
        nickname: cleanNick,
      });

      setRegisterCodeHint(res.verificationCode || null);
      if (res.verificationCode) {
        setRegisterVerifyCode(res.verificationCode);
      }
      setRegisterVerifyModalOpen(true);

      Alert.alert(
        res.verificationCode ? 'Código de Autenticación Generado' : 'Revisa tu correo',
        res.verificationCode
          ? `Hemos generado tu código de seguridad:\n\n🔑 ${res.verificationCode}\n\nDigítalo a continuación para finalizar la creación de tu cuenta.`
          : `Te enviamos un código de 6 dígitos a ${cleanEmail}.\n\nDigítalo a continuación para finalizar la creación de tu cuenta. Si no lo ves, revisa la carpeta de spam.`,
      );
    } catch (err: any) {
      Alert.alert(
        'Error de Registro',
        err.message || 'No fue posible procesar la solicitud de registro.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFinalizeRegistration = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanNick = nickname.trim().replace('@', '');
    const cleanCode = registerVerifyCode.trim();

    if (!cleanCode || cleanCode.length < 6) {
      Alert.alert('Código incompleto', 'Por favor digita el código de autenticación de 6 dígitos.');
      return;
    }

    setRegisterVerifyLoading(true);
    try {
      const heightNum = parseFloat(height) || 175;
      const res = await apiRegister({
        email: cleanEmail,
        password,
        name: name.trim(),
        nickname: cleanNick,
        gender,
        height: heightNum,
        birthDate: birthDate.trim(),
        age: calculatedAge,
        verificationCode: cleanCode,
      });

      setAuth(res.token, res.user);
      setUserProfile({
        name: name.trim(),
        nickname: res.user.nickname || cleanNick,
        gender,
        height: heightNum,
        birthDate: birthDate.trim(),
        age: calculatedAge,
      });
      setRegisterVerifyModalOpen(false);
      pullUserDataFromDatabase().catch(() => {});
      Alert.alert('¡Cuenta Verificada!', 'Tu registro se ha completado exitosamente. ¡Bienvenido a Evolve!');
    } catch (err: any) {
      Alert.alert('Error de Verificación', err.message || 'El código digitado es incorrecto o ha expirado.');
    } finally {
      setRegisterVerifyLoading(false);
    }
  };

  const handleResendRegisterCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanNick = nickname.trim().replace('@', '');
    setRegisterVerifyLoading(true);
    try {
      const res = await apiSendRegisterCode({
        email: cleanEmail,
        nickname: cleanNick,
      });
      setRegisterCodeHint(res.verificationCode || null);
      if (res.verificationCode) {
        setRegisterVerifyCode(res.verificationCode);
      }
      Alert.alert(
        res.verificationCode ? 'Nuevo Código Generado' : 'Código reenviado',
        res.verificationCode
          ? `Tu nuevo código de autenticación es:\n\n🔑 ${res.verificationCode}\n\nDigítalo para completar tu registro.`
          : `Te enviamos un código nuevo a ${cleanEmail}. Si no lo ves, revisa la carpeta de spam.`,
      );
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudo reenviar el código.');
    } finally {
      setRegisterVerifyLoading(false);
    }
  };

  const handleRequestRecoveryCode = async () => {
    const clean = recoveryEmail.trim().toLowerCase();
    if (!clean) {
      Alert.alert('Correo requerido', 'Por favor ingresa el correo electrónico de tu cuenta.');
      return;
    }
    setRecoveryLoading(true);
    try {
      const res = await apiForgotPassword(clean);
      setReceivedCodeHint(res.resetCode || null);
      if (res.resetCode) {
        setRecoveryCode(res.resetCode);
      }
      setRecoveryStep(2);
      Alert.alert(
        res.resetCode ? 'Código de Seguridad Generado' : 'Revisa tu correo',
        res.resetCode
          ? `Tu código de recuperación es:\n\n🔑 ${res.resetCode}\n\nIngrésalo junto a tu nueva contraseña para continuar.`
          : `Si ${clean} está registrado, te enviamos un código de recuperación. Ingrésalo junto a tu nueva contraseña. Si no lo ves, revisa la carpeta de spam.`,
      );
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudo generar el código.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleResetPassword = async () => {
    const clean = recoveryEmail.trim().toLowerCase();
    if (!recoveryCode.trim()) {
      Alert.alert('Código requerido', 'Por favor ingresa el código de 6 dígitos.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Contraseña corta', 'La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      Alert.alert('No coinciden', 'La confirmación de la contraseña no coincide.');
      return;
    }

    setRecoveryLoading(true);
    try {
      const res = await apiResetPassword({
        email: clean,
        code: recoveryCode.trim(),
        newPassword,
      });

      Alert.alert('¡Contraseña Restablecida!', res.message);
      setForgotModalOpen(false);
      setEmail(clean);
      setPassword(newPassword);
      setMode('login');
    } catch (err: any) {
      Alert.alert('Error al restablecer', err.message || 'No fue posible restablecer la contraseña.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleTestServer = async () => {
    setTestingServer(true);
    const res = await checkServerHealth(inputServerUrl);
    setTestingServer(false);
    if (res.ok) {
      Alert.alert('Servidor Conectado', '¡Conexión exitosa con el backend de Evolve!');
    } else {
      Alert.alert('Error de Conexión', res.message);
    }
  };

  const handleSaveServerUrl = async () => {
    await setServerUrl(inputServerUrl);
    setServerModalOpen(false);
    Alert.alert('Servidor Actualizado', `Conectando ahora a: ${inputServerUrl}`);
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      {/* FONDO TEMÁTICO GYM & ANIME ANIMADO */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Orbe 1: Superior Izquierdo con pulso y traslación */}
        <Animated.View
          style={[
            styles.animeEnergyOrb,
            {
              top: -60,
              left: -50,
              width: 240,
              height: 240,
              borderRadius: 120,
              backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.22),
              transform: [
                {
                  translateY: floatOrb1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 32],
                  }),
                },
                {
                  translateX: floatOrb1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 24],
                  }),
                },
                {
                  scale: floatOrb1.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [1, 1.14, 1],
                  }),
                },
              ],
            },
          ]}
        />

        {/* Orbe 2: Inferior Derecho */}
        <Animated.View
          style={[
            styles.animeEnergyOrb,
            {
              bottom: 60,
              right: -60,
              width: 260,
              height: 260,
              borderRadius: 130,
              backgroundColor: getPaletteColorWithAlpha(palette.secondary, 0.18),
              transform: [
                {
                  translateY: floatOrb2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -38],
                  }),
                },
                {
                  translateX: floatOrb2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -26],
                  }),
                },
              ],
            },
          ]}
        />

        {/* Orbe 3: Aura de Energía Central */}
        <Animated.View
          style={[
            styles.animeEnergyOrb,
            {
              top: SCREEN_HEIGHT * 0.36,
              left: SCREEN_WIDTH * 0.15,
              width: 280,
              height: 280,
              borderRadius: 140,
              backgroundColor: getPaletteColorWithAlpha(palette.accent || palette.primary, 0.12),
              transform: [
                {
                  scale: auraPulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.94, 1.18],
                  }),
                },
              ],
              opacity: auraPulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.35, 0.7],
              }),
            },
          ]}
        />

        {/* Glifos Temáticos Gym & Anime Flotantes */}
        <Animated.View
          style={[
            styles.floatingGymBadge,
            {
              top: 100,
              right: 28,
              transform: [
                {
                  translateY: floatOrb1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -16],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="barbell" size={26} color={getPaletteColorWithAlpha(palette.primary, 0.28)} />
        </Animated.View>

        <Animated.View
          style={[
            styles.floatingGymBadge,
            {
              top: SCREEN_HEIGHT * 0.44,
              left: 20,
              transform: [
                {
                  translateY: floatOrb2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 20],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="flash" size={24} color={getPaletteColorWithAlpha(palette.secondary, 0.28)} />
        </Animated.View>

        <Animated.View
          style={[
            styles.floatingGymBadge,
            {
              bottom: 150,
              left: 36,
              transform: [
                {
                  translateY: floatOrb3.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -18],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="flame" size={26} color={getPaletteColorWithAlpha(palette.primary, 0.26)} />
        </Animated.View>

        {/* Kanji sutiles decorativos de disciplina y fuerza */}
        <Text
          style={[
            styles.bgKanjiDecor,
            {
              top: 65,
              left: 20,
              color: getPaletteColorWithAlpha(palette.primary, 0.08),
            },
          ]}
        >
          鍛
        </Text>
        <Text
          style={[
            styles.bgKanjiDecor,
            {
              bottom: 110,
              right: 20,
              color: getPaletteColorWithAlpha(palette.secondary, 0.08),
            },
          ]}
        >
          力
        </Text>
      </View>

      {/* ==========================================================
          VISTA DEL FORMULARIO DE LOGIN / REGISTRO
      ========================================================== */}
      <Animated.View
        style={{
          flex: 1,
          opacity: formEntryOpacity,
          transform: [{ translateY: formEntryTranslateY }],
        }}
      >
        {/* Kanji temático Gym/Anime 限界突破 (solo en negro, sin icono, borde ni fondo) */}
        <Text style={styles.genkaiKanjiText}>限界突破</Text>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 230 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Cabecera / Identidad de Marca */}
            <View style={styles.heroSection}>
              <EvolveLogo width={260} height={80} style={{ alignSelf: 'center' }} />
              <Text style={[styles.brandSubtitle, { color: palette.textSub }]}>
                {mode === 'login'
                  ? 'Eleva tu entrenamiento, supera tus límites y compite con tu comunidad'
                  : 'Únete a la nueva era del fitness: retos, nutrición y comunidad'}
              </Text>
            </View>

            {/* Selector de Pestaña Animado: Login / Registro */}
            <View
              style={[
                styles.segmentedContainer,
                {
                  backgroundColor: palette.cardBg,
                  borderColor: palette.border,
                  position: 'relative',
                  overflow: 'hidden',
                },
              ]}
              onLayout={(e) => setSegmentedWidth(e.nativeEvent.layout.width)}
            >
              {segmentedWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.slidingTabPill,
                    {
                      width: (segmentedWidth - 8) / 2,
                      transform: [
                        {
                          translateX: modePillAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, (segmentedWidth - 8) / 2],
                          }),
                        },
                      ],
                      backgroundColor: palette.primary,
                      shadowColor: palette.primary,
                    },
                  ]}
                />
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleSwitchMode('login')}
                style={styles.segmentedBtn}
              >
                <Ionicons
                  name="log-in-outline"
                  size={16}
                  color={mode === 'login' ? '#FFFFFF' : palette.textSub}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.segmentedBtnText,
                    { color: mode === 'login' ? '#FFFFFF' : palette.textSub },
                    mode === 'login' && { fontWeight: '800' },
                  ]}
                >
                  Iniciar Sesión
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleSwitchMode('register')}
                style={styles.segmentedBtn}
              >
                <Ionicons
                  name="person-add-outline"
                  size={16}
                  color={mode === 'register' ? '#FFFFFF' : palette.textSub}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.segmentedBtnText,
                    { color: mode === 'register' ? '#FFFFFF' : palette.textSub },
                    mode === 'register' && { fontWeight: '800' },
                  ]}
                >
                  Registrarse
                </Text>
              </TouchableOpacity>
            </View>

            {/* Formulario con animación de transición fluida */}
            <Animated.View
              style={[
                styles.formCard,
                {
                  backgroundColor: palette.cardBg,
                  borderColor: palette.border,
                  opacity: modeFadeAnim,
                  transform: [{ translateY: modeTranslateAnim }],
                },
              ]}
            >
              {mode === 'register' && (
                <>
                  <Text style={[styles.inputLabel, { color: palette.textSub }]}>NOMBRE COMPLETO</Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="person-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="Ej. Sergio Tamayo"
                      placeholderTextColor={palette.textSub}
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                      onFocus={() => scrollRef.current?.scrollTo({ y: 110, animated: true })}
                    />
                  </View>

                  {/* Nickname como ID único con comprobación de disponibilidad */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 6 }}>
                    <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 0, marginBottom: 0 }]}>
                      APODO / NICKNAME (ID ÚNICO)
                    </Text>
                    {nickStatus.checking && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <ActivityIndicator size="small" color={palette.primary} />
                        <Text style={{ fontSize: 11, color: palette.textSub, fontWeight: '600' }}>Verificando...</Text>
                      </View>
                    )}
                    {!nickStatus.checking && nickStatus.available !== null && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons
                          name={nickStatus.available ? 'checkmark-circle' : 'close-circle'}
                          size={14}
                          color={nickStatus.available ? '#10B981' : '#EF4444'}
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color: nickStatus.available ? '#10B981' : '#EF4444',
                          }}
                        >
                          {nickStatus.available ? 'Disponible' : 'No disponible'}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={[
                      styles.inputWrapper,
                      {
                        backgroundColor: palette.bg,
                        borderColor:
                          nickStatus.available === false
                            ? '#EF4444'
                            : nickStatus.available === true
                            ? '#10B981'
                            : palette.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="at-outline"
                      size={17}
                      color={
                        nickStatus.available === false
                          ? '#EF4444'
                          : nickStatus.available === true
                          ? '#10B981'
                          : palette.primary
                      }
                    />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="Ej. Sertic78"
                      placeholderTextColor={palette.textSub}
                      value={nickname}
                      onChangeText={(val) => setNickname(val.replace(/\s+/g, ''))}
                      autoCapitalize="none"
                      autoCorrect={false}
                      onFocus={() => scrollRef.current?.scrollTo({ y: 190, animated: true })}
                    />
                  </View>

                  {nickStatus.message ? (
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: nickStatus.offline ? '#F59E0B' : nickStatus.available ? '#10B981' : '#EF4444',
                        marginTop: 3,
                        marginBottom: 4,
                        marginLeft: 2,
                      }}
                    >
                      {nickStatus.message}
                    </Text>
                  ) : null}

                  {/* Datos Biométricos Requeridos: Género, Altura y Fecha de Nacimiento */}
                  <Text style={[styles.inputLabel, { color: palette.textSub }]}>GÉNERO BIOLÓGICO</Text>
                  <View style={styles.genderRow}>
                    {(['Masculino', 'Femenino'] as GenderOption[]).map((g) => {
                      const isSel = gender === g;
                      return (
                        <Pressable
                          key={g}
                          style={[
                            styles.genderBtn,
                            {
                              backgroundColor: isSel ? palette.primary : palette.bg,
                              borderColor: isSel ? palette.primary : palette.border,
                            },
                          ]}
                          onPress={() => setGender(g)}
                        >
                          <Ionicons
                            name={g === 'Masculino' ? 'male' : 'female'}
                            size={15}
                            color={isSel ? '#FFFFFF' : palette.textSub}
                          />
                          <Text
                            style={[
                              styles.genderBtnText,
                              { color: isSel ? '#FFFFFF' : palette.text },
                            ]}
                          >
                            {g}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: palette.textSub }]}>ALTURA (CM)</Text>
                      <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                        <Ionicons name="resize-outline" size={16} color={palette.primary} />
                        <TextInput
                          style={[styles.textInput, { color: palette.text }]}
                          placeholder="Ej. 178"
                          placeholderTextColor={palette.textSub}
                          value={height}
                          onChangeText={setHeight}
                          keyboardType="numeric"
                          onFocus={() => scrollRef.current?.scrollTo({ y: 620, animated: true })}
                        />
                      </View>
                    </View>

                    <View style={{ flex: 1.35 }}>
                      <Text style={[styles.inputLabel, { color: palette.textSub }]}>
                        FECHA DE NACIMIENTO
                      </Text>
                      {HAS_NATIVE_DATE_PICKER ? (
                        <Pressable
                          onPress={() => {
                            Keyboard.dismiss();
                            birthPicker.open();
                          }}
                          style={({ pressed }) => [
                            styles.inputWrapper,
                            { backgroundColor: palette.bg, borderColor: palette.border, opacity: pressed ? 0.7 : 1 },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel="Elegir fecha de nacimiento"
                        >
                          <Ionicons name="calendar-outline" size={16} color={palette.primary} />
                          <Text style={[styles.textInput, { color: palette.text, paddingVertical: 0 }]} numberOfLines={1}>
                            {formatBirthDate(birthDate)}
                          </Text>
                          <Ionicons name="chevron-down" size={14} color={palette.textSub} />
                        </Pressable>
                      ) : (
                        <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                          <Ionicons name="calendar-outline" size={16} color={palette.primary} />
                          <TextInput
                            style={[styles.textInput, { color: palette.text }]}
                            placeholder="2000-05-14"
                            placeholderTextColor={palette.textSub}
                            value={birthDate}
                            onChangeText={setBirthDate}
                            onFocus={() => scrollRef.current?.scrollTo({ y: 340, animated: true })}
                          />
                        </View>
                      )}
                      {birthPicker.element}
                    </View>
                  </View>

                  {/* Badge informativo de edad calculada */}
                  <View style={[styles.ageBadgeRow, { backgroundColor: `${palette.primary}15`, borderColor: `${palette.primary}35` }]}>
                    <Ionicons name="sparkles" size={14} color={palette.primary} />
                    <Text style={[styles.ageBadgeText, { color: palette.text }]}>
                      Edad calculada: <Text style={{ fontWeight: '900', color: palette.primary }}>{calculatedAge} años</Text> (se usará en el cálculo calórico de Metas)
                    </Text>
                  </View>
                </>
              )}

              <Text style={[styles.inputLabel, { color: palette.textSub }]}>
                {mode === 'login' ? 'CORREO ELECTRÓNICO O NICKNAME' : 'CORREO ELECTRÓNICO'}
              </Text>
              <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                <Ionicons
                  name={mode === 'login' ? 'person-circle-outline' : 'mail-outline'}
                  size={17}
                  color={palette.primary}
                />
                <TextInput
                  style={[styles.textInput, { color: palette.text }]}
                  placeholder={mode === 'login' ? 'tu@correo.com o @apodo' : 'tu@correo.com'}
                  placeholderTextColor={palette.textSub}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType={mode === 'login' ? 'default' : 'email-address'}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => scrollRef.current?.scrollTo({ y: mode === 'login' ? 140 : 440, animated: true })}
                />
              </View>

              {/* Fila de Contraseña con enlace '¿Olvidaste tu contraseña?' al lado izquierdo, arriba del input */}
              <View style={styles.passwordHeaderRow}>
                <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 0, marginBottom: 0 }]}>
                  CONTRASEÑA
                </Text>
                {mode === 'login' && (
                  <Pressable
                    style={styles.forgotInlineBtn}
                    onPress={() => {
                      setRecoveryEmail(email.trim());
                      setRecoveryStep(1);
                      setRecoveryCode('');
                      setNewPassword('');
                      setConfirmNewPassword('');
                      setReceivedCodeHint(null);
                      setForgotModalOpen(true);
                    }}
                    hitSlop={8}
                  >
                    <Text style={[styles.forgotInlineDot, { color: palette.textSub }]}>·</Text>
                    <Ionicons name="key-outline" size={12} color={palette.primary} />
                    <Text style={[styles.forgotInlineText, { color: palette.primary }]}>
                      ¿Olvidaste tu contraseña?
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                <Ionicons name="lock-closed-outline" size={17} color={palette.primary} />
                <TextInput
                  style={[styles.textInput, { color: palette.text }]}
                  placeholder="Al menos 6 caracteres"
                  placeholderTextColor={palette.textSub}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  onFocus={() => scrollRef.current?.scrollTo({ y: mode === 'login' ? 220 : 530, animated: true })}
                />
                <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={8}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={palette.textSub}
                  />
                </Pressable>
              </View>

              {mode === 'register' && (
                <>
                  <Text style={[styles.inputLabel, { color: palette.textSub }]}>CONFIRMAR CONTRASEÑA</Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="shield-checkmark-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="Repite tu contraseña"
                      placeholderTextColor={palette.textSub}
                      value={confirmPassword}
                      onFocus={() => scrollRef.current?.scrollTo({ y: 340, animated: true })}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                    />
                  </View>
                </>
              )}

              {/* Botón de Envío Principal */}
              <Pressable
                style={({ pressed }) => [
                  styles.submitBtn,
                  pressed && { transform: [{ scale: 0.98 }] },
                  loading && { opacity: 0.7 },
                ]}
                onPress={handleSubmit}
                disabled={loading}
              >
                <LinearGradient
                  colors={[palette.primary, palette.secondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitBtnGradient}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Ionicons
                        name={mode === 'login' ? 'log-in-outline' : 'person-add-outline'}
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text style={styles.submitBtnText}>
                        {mode === 'login' ? 'Entrar a Evolve' : 'Crear Mi Cuenta'}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>

      {/* ==========================================================
          OVERLAY INTRO SPLASH ANIMADO (SUAVE, PROFESIONAL, CORTO)
      ========================================================== */}
      {showIntroSplash && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.splashOverlay,
            {
              backgroundColor: palette.bg,
              opacity: splashOpacityAnim,
              transform: [{ scale: splashScaleAnim }],
            },
          ]}
          pointerEvents="box-none"
        >
          {/* Fondo con aura y gradiente ambiental */}
          <LinearGradient
            colors={[
              `${palette.primary}25`,
              'transparent',
              `${palette.secondary}15`,
            ]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
          />

          <Pressable style={styles.splashContentCenter} onPress={finishSplash}>
            {/* Halo de luz / aura detrás del logo */}
            <Animated.View
              style={[
                styles.splashLogoAura,
                {
                  backgroundColor: palette.primary,
                  opacity: logoAuraAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 0.22],
                  }),
                  transform: [
                    {
                      scale: logoAuraAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.8, 1.4],
                      }),
                    },
                  ],
                },
              ]}
            />

            {/* Logo de Evolve con animación elástica suave */}
            <Animated.View
              style={{
                opacity: logoOpacityAnim,
                transform: [{ scale: logoScaleAnim }],
              }}
            >
              <EvolveLogo width={280} height={90} />
            </Animated.View>

            {/* Slogan de bienvenida */}
            <Animated.View
              style={{
                alignItems: 'center',
                marginTop: 14,
                opacity: sloganFadeAnim,
                transform: [{ translateY: sloganTranslateAnim }],
              }}
            >
              <View style={[styles.splashBadge, { backgroundColor: `${palette.primary}18`, borderColor: `${palette.primary}35` }]}>
                <Ionicons name="flash" size={13} color={palette.primary} />
                <Text style={[styles.splashBadgeText, { color: palette.primary }]}>
                  ELEVA TU POTENCIAL · SUPERA TUS LÍMITES
                </Text>
              </View>
            </Animated.View>
          </Pressable>
        </Animated.View>
      )}

      {/* MODAL PARA CONFIGURAR URL DEL SERVIDOR BACKEND */}
      {serverModalOpen && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setServerModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <View style={styles.modalHeader}>
                <Ionicons name="server-outline" size={20} color={palette.primary} />
                <Text style={[styles.modalTitle, { color: palette.text }]}>SERVIDOR BACKEND</Text>
              </View>

              <Text style={[styles.modalSubtitle, { color: palette.textSub }]}>
                Ajusta la dirección IP de tu servidor si estás probando la app en un dispositivo físico.
              </Text>

              <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 14 }]}>URL DEL SERVIDOR</Text>
              <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                <Ionicons name="link-outline" size={17} color={palette.primary} />
                <TextInput
                  style={[styles.textInput, { color: palette.text }]}
                  placeholder="http://192.168.x.x:3001"
                  placeholderTextColor={palette.textSub}
                  value={inputServerUrl}
                  onChangeText={setInputServerUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={{ marginTop: 14, flexDirection: 'row', justifyContent: 'flex-end' }}>
                <Pressable
                  style={[styles.testBtn, { borderColor: palette.primary }]}
                  onPress={handleTestServer}
                  disabled={testingServer}
                >
                  {testingServer ? (
                    <ActivityIndicator size="small" color={palette.primary} />
                  ) : (
                    <>
                      <Ionicons name="pulse-outline" size={15} color={palette.primary} />
                      <Text style={[styles.testBtnText, { color: palette.primary }]}>Probar Conexión</Text>
                    </>
                  )}
                </Pressable>
              </View>

              <View style={styles.modalActionRow}>
                <Pressable
                  style={[styles.modalCancelBtn, { borderColor: palette.border }]}
                  onPress={() => setServerModalOpen(false)}
                >
                  <Text style={[styles.modalCancelText, { color: palette.textSub }]}>Cancelar</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalSaveBtn, { backgroundColor: palette.primary }]}
                  onPress={handleSaveServerUrl}
                >
                  <Text style={styles.modalSaveText}>Guardar</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* MODAL DE RECUPERACIÓN DE CONTRASEÑA FUNCIONAL */}
      {forgotModalOpen && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setForgotModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <View style={styles.modalHeader}>
                <Ionicons name="key" size={20} color={palette.primary} />
                <Text style={[styles.modalTitle, { color: palette.text }]}>RECUPERAR CONTRASEÑA</Text>
              </View>

              <Text style={[styles.modalSubtitle, { color: palette.textSub }]}>
                {recoveryStep === 1
                  ? 'Ingresa tu correo registrado para generar un código seguro de verificación.'
                  : `Ingresa el código de 6 dígitos generado para ${recoveryEmail} y define tu nueva contraseña.`}
              </Text>

              {recoveryStep === 1 ? (
                <>
                  <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 14 }]}>
                    CORREO ELECTRÓNICO REGISTRADO
                  </Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="mail-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="tu@correo.com"
                      placeholderTextColor={palette.textSub}
                      value={recoveryEmail}
                      onChangeText={setRecoveryEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>

                  <View style={styles.modalActionRow}>
                    <Pressable
                      style={[styles.modalCancelBtn, { borderColor: palette.border }]}
                      onPress={() => setForgotModalOpen(false)}
                      disabled={recoveryLoading}
                    >
                      <Text style={[styles.modalCancelText, { color: palette.textSub }]}>Cancelar</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.modalSaveBtn, { backgroundColor: palette.primary }]}
                      onPress={handleRequestRecoveryCode}
                      disabled={recoveryLoading}
                    >
                      {recoveryLoading ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.modalSaveText}>Solicitar Código</Text>
                      )}
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  {receivedCodeHint && (
                    <View style={[styles.recoveryCodeCard, { backgroundColor: `${palette.primary}15`, borderColor: `${palette.primary}40` }]}>
                      <Ionicons name="shield-checkmark" size={16} color={palette.primary} />
                      <Text style={[styles.recoveryCodeHint, { color: palette.text }]}>
                        Código de seguridad: <Text style={{ fontWeight: '900', color: palette.primary }}>{receivedCodeHint}</Text>
                      </Text>
                    </View>
                  )}

                  <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 10 }]}>
                    CÓDIGO DE VERIFICACIÓN (6 DÍGITOS)
                  </Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="barcode-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text, letterSpacing: 2, fontWeight: '800' }]}
                      placeholder="123456"
                      placeholderTextColor={palette.textSub}
                      value={recoveryCode}
                      onChangeText={setRecoveryCode}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>

                  <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 10 }]}>
                    NUEVA CONTRASEÑA
                  </Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="lock-closed-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="Mínimo 6 caracteres"
                      placeholderTextColor={palette.textSub}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry={!showRecoveryPassword}
                      autoCapitalize="none"
                    />
                    <Pressable onPress={() => setShowRecoveryPassword((p) => !p)} hitSlop={8}>
                      <Ionicons
                        name={showRecoveryPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={17}
                        color={palette.textSub}
                      />
                    </Pressable>
                  </View>

                  <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 10 }]}>
                    CONFIRMAR NUEVA CONTRASEÑA
                  </Text>
                  <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Ionicons name="shield-checkmark-outline" size={17} color={palette.primary} />
                    <TextInput
                      style={[styles.textInput, { color: palette.text }]}
                      placeholder="Repite la contraseña"
                      placeholderTextColor={palette.textSub}
                      value={confirmNewPassword}
                      onChangeText={setConfirmNewPassword}
                      secureTextEntry={!showRecoveryPassword}
                      autoCapitalize="none"
                    />
                  </View>

                  <View style={styles.modalActionRow}>
                    <Pressable
                      style={[styles.modalCancelBtn, { borderColor: palette.border }]}
                      onPress={() => setRecoveryStep(1)}
                      disabled={recoveryLoading}
                    >
                      <Text style={[styles.modalCancelText, { color: palette.textSub }]}>Atrás</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.modalSaveBtn, { backgroundColor: palette.primary }]}
                      onPress={handleResetPassword}
                      disabled={recoveryLoading}
                    >
                      {recoveryLoading ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.modalSaveText}>Restablecer</Text>
                      )}
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>
      )}
      {/* MODAL DE VERIFICACIÓN CON CÓDIGO PARA FINALIZAR REGISTRO */}
      {registerVerifyModalOpen && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setRegisterVerifyModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
              <View style={styles.modalHeader}>
                <Ionicons name="shield-checkmark" size={20} color={palette.primary} />
                <Text style={[styles.modalTitle, { color: palette.text }]}>VERIFICA TU CORREO</Text>
              </View>

              <Text style={[styles.modalSubtitle, { color: palette.textSub }]}>
                Para garantizar la seguridad y que cada cuenta sea única, digita el código de 6 dígitos que enviamos a:
              </Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4 }}>
                <Ionicons name="mail" size={14} color={palette.primary} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: palette.text }}>
                  {email.trim().toLowerCase()}
                </Text>
              </View>

              {registerCodeHint && (
                <View style={[styles.recoveryCodeCard, { backgroundColor: `${palette.primary}15`, borderColor: `${palette.primary}40` }]}>
                  <Ionicons name="key" size={16} color={palette.primary} />
                  <Text style={[styles.recoveryCodeHint, { color: palette.text }]}>
                    Código de autenticación: <Text style={{ fontWeight: '900', color: palette.primary }}>{registerCodeHint}</Text>
                  </Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: palette.textSub, marginTop: 12 }]}>
                DIGITA EL CÓDIGO (6 DÍGITOS)
              </Text>
              <View style={[styles.inputWrapper, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                <Ionicons name="barcode-outline" size={18} color={palette.primary} />
                <TextInput
                  style={[styles.textInput, { color: palette.text, letterSpacing: 4, fontWeight: '900', fontSize: 16 }]}
                  placeholder="123456"
                  placeholderTextColor={palette.textSub}
                  value={registerVerifyCode}
                  onChangeText={setRegisterVerifyCode}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </View>

              <View style={{ marginTop: 10, alignItems: 'center' }}>
                <Pressable onPress={handleResendRegisterCode} disabled={registerVerifyLoading} hitSlop={8}>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.primary }}>
                    ¿No recibiste el código? Reenviar código
                  </Text>
                </Pressable>
              </View>

              <View style={styles.modalActionRow}>
                <Pressable
                  style={[styles.modalCancelBtn, { borderColor: palette.border }]}
                  onPress={() => setRegisterVerifyModalOpen(false)}
                  disabled={registerVerifyLoading}
                >
                  <Text style={[styles.modalCancelText, { color: palette.textSub }]}>Modificar Datos</Text>
                </Pressable>

                <Pressable
                  style={[styles.modalSaveBtn, { backgroundColor: palette.primary }]}
                  onPress={handleFinalizeRegistration}
                  disabled={registerVerifyLoading}
                >
                  {registerVerifyLoading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.modalSaveText}>Finalizar Registro</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Splash Overlay
  splashOverlay: {
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashContentCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 20,
  },
  splashLogoAura: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
  },
  splashBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  splashBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 1.2,
  },

  passwordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    marginTop: 10,
    marginBottom: 6,
  },
  forgotInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  forgotInlineDot: {
    fontSize: 12,
    fontWeight: '700',
  },
  forgotInlineText: {
    fontSize: 11,
    fontWeight: '700',
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  genderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  genderBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  ageBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
    marginBottom: 4,
  },
  ageBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recoveryCodeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 4,
  },
  recoveryCodeHint: {
    fontSize: 12,
    fontWeight: '700',
  },
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 48 : 36,
    paddingBottom: 40,
  },
  genkaiKanjiText: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 16 : 12,
    right: 18,
    zIndex: 100,
    fontSize: 14,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 1.5,
    fontFamily: Platform.OS === 'ios' ? 'Hiragino Mincho ProN' : 'serif',
  },
  heroSection: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 24,
  },
  brandSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 20,
  },
  segmentedContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    marginBottom: 18,
  },
  segmentedBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  slidingTabPill: {
    position: 'absolute',
    top: 4,
    left: 4,
    bottom: 4,
    borderRadius: 9,
    zIndex: 1,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  animeEnergyOrb: {
    position: 'absolute',
    opacity: 0.8,
  },
  floatingGymBadge: {
    position: 'absolute',
    opacity: 0.9,
  },
  bgKanjiDecor: {
    position: 'absolute',
    fontSize: 54,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Hiragino Mincho ProN' : 'serif',
  },
  segmentedBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  formCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  inputLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 10,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 20,
    borderRadius: 14,
    overflow: 'hidden',
  },
  submitBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalSubtitle: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  testBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
