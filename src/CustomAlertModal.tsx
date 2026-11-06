import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ColorPalette } from './store';

export interface CustomAlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export type CustomAlertType = 'success' | 'info' | 'warning' | 'error' | 'flame' | 'rocket' | 'friend' | 'delete';

export interface CustomAlertProps {
  visible: boolean;
  title: string;
  message?: string;
  type?: CustomAlertType;
  icon?: string;
  buttons?: CustomAlertButton[];
  onClose: () => void;
  palette?: ColorPalette;
  titleFont?: string;
  subtitleFont?: string;
  bodyFont?: string;
}

const defaultPalette: ColorPalette = {
  id: 'cyberpunk',
  name: 'Cyberpunk Purple',
  primary: '#8B5CF6',
  secondary: '#EC4899',
  accent: '#3B82F6',
  bg: '#0F172A',
  cardBg: '#1E293B',
  border: '#334155',
  text: '#F8FAFC',
  textSub: '#94A3B8',
  isDark: true,
  colors: ['#8B5CF6', '#EC4899'],
};

export function useCustomAlert() {
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message?: string;
    type?: CustomAlertType;
    icon?: string;
    buttons?: CustomAlertButton[];
  }>({
    visible: false,
    title: '',
  });

  const showAlert = useCallback(
    (
      title: string,
      message?: string,
      type: CustomAlertType = 'success',
      buttons?: CustomAlertButton[],
      icon?: string
    ) => {
      setAlertConfig({
        visible: true,
        title,
        message,
        type,
        buttons,
        icon,
      });
    },
    []
  );

  const hideAlert = useCallback(() => {
    setAlertConfig((prev) => ({ ...prev, visible: false }));
  }, []);

  return {
    alertConfig,
    showAlert,
    hideAlert,
    setAlertConfig,
  };
}

export function CustomAlertModal({
  visible,
  title,
  message,
  type = 'success',
  icon,
  buttons,
  onClose,
  palette = defaultPalette,
  titleFont,
  subtitleFont,
  bodyFont,
}: CustomAlertProps) {
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.85);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6.5,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!visible) return null;

  // Resolver colores e icono según el tipo
  let iconName: any = 'checkmark-circle';
  let gradientColors: [string, string] = [palette.primary || '#8B5CF6', palette.secondary || '#EC4899'];
  let glowColor = palette.primary || '#8B5CF6';

  switch (type) {
    case 'rocket':
      iconName = 'rocket';
      gradientColors = [palette.primary || '#8B5CF6', '#3B82F6'];
      glowColor = '#3B82F6';
      break;
    case 'flame':
      iconName = 'flame';
      gradientColors = ['#EF4444', '#F97316'];
      glowColor = '#EF4444';
      break;
    case 'friend':
      iconName = 'people';
      gradientColors = ['#6366F1', palette.primary || '#8B5CF6'];
      glowColor = '#6366F1';
      break;
    case 'warning':
      iconName = 'alert-circle';
      gradientColors = ['#F59E0B', '#D97706'];
      glowColor = '#F59E0B';
      break;
    case 'error':
      iconName = 'close-circle';
      gradientColors = ['#EF4444', '#B91C1C'];
      glowColor = '#EF4444';
      break;
    case 'delete':
      iconName = 'trash-outline';
      gradientColors = ['#EF4444', '#DC2626'];
      glowColor = '#EF4444';
      break;
    case 'info':
      iconName = 'information-circle';
      gradientColors = [palette.primary || '#8B5CF6', palette.secondary || '#EC4899'];
      glowColor = palette.primary || '#8B5CF6';
      break;
    case 'success':
    default:
      iconName = 'checkmark-circle';
      gradientColors = ['#10B981', '#059669'];
      glowColor = '#10B981';
      break;
  }

  if (icon) {
    iconName = icon;
  }

  const effectiveButtons: CustomAlertButton[] =
    buttons && buttons.length > 0
      ? buttons
      : [{ text: 'Entendido', style: 'default', onPress: onClose }];

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={alertStyles.backdrop}>
        <Animated.View
          style={[
            alertStyles.alertCard,
            {
              backgroundColor: palette.cardBg,
              borderColor: palette.border,
              shadowColor: glowColor,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Aura / Icono Superior */}
          <View style={alertStyles.iconAnchor}>
            <View
              style={[
                alertStyles.iconAura,
                {
                  backgroundColor: glowColor,
                  opacity: 0.22,
                },
              ]}
            />
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={alertStyles.iconGradient}
            >
              <Ionicons name={iconName} size={30} color="#FFFFFF" />
            </LinearGradient>
          </View>

          {/* Título */}
          <Text
            style={[
              alertStyles.titleText,
              { color: palette.text, fontFamily: titleFont },
            ]}
          >
            {title}
          </Text>

          {/* Mensaje */}
          {Boolean(message) && (
            <Text
              style={[
                alertStyles.messageText,
                { color: palette.textSub, fontFamily: bodyFont },
              ]}
            >
              {message}
            </Text>
          )}

          {/* Botones de Acción */}
          <View
            style={[
              alertStyles.buttonsRow,
              effectiveButtons.length > 1 && alertStyles.buttonsRowMultiple,
            ]}
          >
            {effectiveButtons.map((btn, idx) => {
              const isDestructive = btn.style === 'destructive';
              const isCancel = btn.style === 'cancel';

              if (isCancel) {
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.75}
                    onPress={() => {
                      if (btn.onPress) btn.onPress();
                      else onClose();
                    }}
                    style={[
                      alertStyles.btnCancel,
                      {
                        borderColor: palette.border,
                        backgroundColor: palette.isDark ? '#1E293B' : '#F1F5F9',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        alertStyles.btnCancelText,
                        { color: palette.textSub, fontFamily: subtitleFont },
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              }

              const btnColors: [string, string] = isDestructive
                ? ['#EF4444', '#DC2626']
                : gradientColors;

              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (btn.onPress) btn.onPress();
                    else onClose();
                  }}
                  style={effectiveButtons.length > 1 ? alertStyles.btnFlex : alertStyles.btnFull}
                >
                  <LinearGradient
                    colors={btnColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={alertStyles.btnGradient}
                  >
                    <Text
                      style={[
                        alertStyles.btnText,
                        { fontFamily: subtitleFont },
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const alertStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 10, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    zIndex: 999999,
  },
  alertCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1.5,
    paddingHorizontal: 22,
    paddingTop: 36,
    paddingBottom: 22,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 12,
    position: 'relative',
  },
  iconAnchor: {
    position: 'absolute',
    top: -28,
    alignSelf: 'center',
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconAura: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  iconGradient: {
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  titleText: {
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.2,
    marginBottom: 8,
    marginTop: 4,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 6,
  },
  buttonsRow: {
    width: '100%',
  },
  buttonsRowMultiple: {
    flexDirection: 'row',
    gap: 10,
  },
  btnFull: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
  },
  btnFlex: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  btnGradient: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
