import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Modal,
  TextInput,
  Animated,
  Easing,
  Platform,
  Alert,
  KeyboardAvoidingView,
  Keyboard,
  Image,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import Svg, {
  Path,
  Circle,
  G,
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Line,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync as requestMediaLibrarySavePerm } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { CustomAlertModal, useCustomAlert } from './CustomAlertModal';
import { C, GRADIENTS, registerThemeSheet, getPaletteColorWithAlpha } from './theme';
import { DateSelector, PrimaryButton, s } from './components';
import {
  useStore,
  getActivePalette,
  dateKey,
  uid,
  BodyPartKey,
  DayMeasurements,
  ProgressPhoto,
  MealBlock,
  Ingredient,
  Exercise,
  WorkoutExercise,
  itemsTotal,
  addMacros,
  ZERO,
} from './store';
import { useShallow } from 'zustand/react/shallow';

/* ==========================================================
   CONFIGURACIÓN Y METADATOS DE PARTES DEL CUERPO
========================================================== */
export type GenderModel =
  | 'male'
  | 'female'
  | 'male_latino'
  | 'female_latina'
  | 'male_white'
  | 'female_white'
  | 'male_afro'
  | 'female_afro';

// Objeto vacío estable: evita que el selector del store devuelva un objeto nuevo en cada render
const EMPTY_NUMBER_RECORD: Record<string, number> = {};

export const CROQUIS_MODELS: {
  key: GenderModel;
  gender: 'male' | 'female';
  title: string;
  subtitle: string;
  badge: string;
  frontImage: any;
  backImage: any;
  /** Miniatura liviana para el selector de modelos (evita decodificar 16 imágenes grandes) */
  thumbImage: any;
}[] = [
  {
    key: 'male',
    gender: 'male',
    title: 'Hombre Asiático (Atlético & Definido)',
    subtitle: 'Estructura esbelta y definida, proporciones atléticas y porte moderno.',
    badge: 'ASIÁTICO FIT',
    frontImage: require('../assets/croquis/male_asian_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/male_asian_front.jpg'),
    backImage: require('../assets/croquis/male_asian_back.jpg'),
  },
  {
    key: 'female',
    gender: 'female',
    title: 'Mujer Asiática (Fit & Esbelta)',
    subtitle: 'Silueta estilizada y tonificada, cintura esculpida y porte elegante.',
    badge: 'FITNESS ASIÁTICA',
    frontImage: require('../assets/croquis/female_asian_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/female_asian_front.jpg'),
    backImage: require('../assets/croquis/female_asian_back.jpg'),
  },
  {
    key: 'male_latino',
    gender: 'male',
    title: 'Hombre Latino (Físico Atlético)',
    subtitle: 'Complexión atlética y definida, piel trigueña cálida y hombros dominantes.',
    badge: 'LATINO FIT',
    frontImage: require('../assets/croquis/male_latino_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/male_latino_front.jpg'),
    backImage: require('../assets/croquis/male_latino_back.jpg'),
  },
  {
    key: 'female_latina',
    gender: 'female',
    title: 'Mujer Latina (Curvas & Tono)',
    subtitle: 'Silueta tonificada y atlética, piel morena cálida y cintura definida.',
    badge: 'LATINA FITNESS',
    frontImage: require('../assets/croquis/female_latina_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/female_latina_front.jpg'),
    backImage: require('../assets/croquis/female_latina_back.jpg'),
  },
  {
    key: 'male_white',
    gender: 'male',
    title: 'Hombre Caucásico (Fuerza & Definición)',
    subtitle: 'Estructura muscular definida, hombros amplios y complexión estilizada.',
    badge: 'ATLETA CLARO',
    frontImage: require('../assets/croquis/male_white_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/male_white_front.jpg'),
    backImage: require('../assets/croquis/male_white_back.jpg'),
  },
  {
    key: 'female_white',
    gender: 'female',
    title: 'Mujer Caucásica (Fit & Esbelta)',
    subtitle: 'Proporciones armónicas y tonificadas, porte fitness y cintura esculpida.',
    badge: 'FITNESS CLARA',
    frontImage: require('../assets/croquis/female_white_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/female_white_front.jpg'),
    backImage: require('../assets/croquis/female_white_back.jpg'),
  },
  {
    key: 'male_afro',
    gender: 'male',
    title: 'Hombre Afro (Potencia & Masa)',
    subtitle: 'Musculatura densa, hombros dominantes y estética imponente.',
    badge: 'POTENCIA AFRO',
    frontImage: require('../assets/croquis/male_afro_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/male_afro_front.jpg'),
    backImage: require('../assets/croquis/male_afro_back.jpg'),
  },
  {
    key: 'female_afro',
    gender: 'female',
    title: 'Mujer Afro (Fuerza & Definición)',
    subtitle: 'Silueta atlética y estilizada, glúteos y piernas torneadas con porte elegante.',
    badge: 'FUERZA AFRO',
    frontImage: require('../assets/croquis/female_afro_front.jpg'),
    thumbImage: require('../assets/croquis/thumbs/female_afro_front.jpg'),
    backImage: require('../assets/croquis/female_afro_back.jpg'),
  },
];

export interface BodyPartInfo {
  key: BodyPartKey;
  label: string;
  shortLabel: string;
  category: 'torso' | 'arms' | 'legs' | 'static';
  interactive: boolean;
  view: 'front' | 'back' | 'both';
  icon: any;
  defaultAvg: number; // Referencia estándar en cm
  unit: string;
}

export const BODY_PARTS_INFO: Record<BodyPartKey, BodyPartInfo> = {
  head: {
    key: 'head',
    label: 'Cabeza',
    shortLabel: 'Cabeza',
    category: 'static',
    interactive: false,
    view: 'both',
    icon: 'person-outline',
    defaultAvg: 56,
    unit: 'cm',
  },
  chest: {
    key: 'chest',
    label: 'Pecho',
    shortLabel: 'Pecho',
    category: 'torso',
    interactive: true,
    view: 'front',
    icon: 'shield-outline',
    defaultAvg: 100,
    unit: 'cm',
  },
  back: {
    key: 'back',
    label: 'Espalda',
    shortLabel: 'Espalda',
    category: 'torso',
    interactive: true,
    view: 'back',
    icon: 'fitness-outline',
    defaultAvg: 110,
    unit: 'cm',
  },
  right_arm: {
    key: 'right_arm',
    label: 'Brazo D',
    shortLabel: 'Brazo D',
    category: 'arms',
    interactive: true,
    view: 'both',
    icon: 'barbell-outline',
    defaultAvg: 36,
    unit: 'cm',
  },
  left_arm: {
    key: 'left_arm',
    label: 'Brazo I',
    shortLabel: 'Brazo I',
    category: 'arms',
    interactive: true,
    view: 'both',
    icon: 'barbell-outline',
    defaultAvg: 36,
    unit: 'cm',
  },
  right_forearm: {
    key: 'right_forearm',
    label: 'Antebrazo derecho',
    shortLabel: 'Antebrazo D',
    category: 'arms',
    interactive: true,
    view: 'both',
    icon: 'hand-left-outline',
    defaultAvg: 29,
    unit: 'cm',
  },
  left_forearm: {
    key: 'left_forearm',
    label: 'Antebrazo izquierdo',
    shortLabel: 'Antebrazo I',
    category: 'arms',
    interactive: true,
    view: 'both',
    icon: 'hand-right-outline',
    defaultAvg: 29,
    unit: 'cm',
  },
  waist: {
    key: 'waist',
    label: 'Cintura',
    shortLabel: 'Cintura',
    category: 'torso',
    interactive: true,
    view: 'front',
    icon: 'ellipse-outline',
    defaultAvg: 80,
    unit: 'cm',
  },
  glutes: {
    key: 'glutes',
    label: 'Glúteos',
    shortLabel: 'Glúteos',
    category: 'torso',
    interactive: true,
    view: 'back',
    icon: 'heart-outline',
    defaultAvg: 96,
    unit: 'cm',
  },
  right_thigh: {
    key: 'right_thigh',
    label: 'Muslo derecho',
    shortLabel: 'Muslo D',
    category: 'legs',
    interactive: true,
    view: 'both',
    icon: 'walk-outline',
    defaultAvg: 58,
    unit: 'cm',
  },
  left_thigh: {
    key: 'left_thigh',
    label: 'Muslo izquierdo',
    shortLabel: 'Muslo I',
    category: 'legs',
    interactive: true,
    view: 'both',
    icon: 'walk-outline',
    defaultAvg: 58,
    unit: 'cm',
  },
  right_calf: {
    key: 'right_calf',
    label: 'Pantorilla derecha',
    shortLabel: 'Gemelo D',
    category: 'legs',
    interactive: true,
    view: 'back',
    icon: 'footsteps-outline',
    defaultAvg: 37,
    unit: 'cm',
  },
  left_calf: {
    key: 'left_calf',
    label: 'Pantorilla izquierda',
    shortLabel: 'Gemelo I',
    category: 'legs',
    interactive: true,
    view: 'back',
    icon: 'footsteps-outline',
    defaultAvg: 37,
    unit: 'cm',
  },
  hands: {
    key: 'hands',
    label: 'Manos',
    shortLabel: 'Manos',
    category: 'static',
    interactive: false,
    view: 'both',
    icon: 'hand-left-outline',
    defaultAvg: 0,
    unit: 'cm',
  },
  feet: {
    key: 'feet',
    label: 'Pies',
    shortLabel: 'Pies',
    category: 'static',
    interactive: false,
    view: 'both',
    icon: 'footsteps-outline',
    defaultAvg: 0,
    unit: 'cm',
  },
};

/* ==========================================================
   PANTALLA PRINCIPAL: SECCIÓN MEDIDAS
========================================================== */
export default function MeasureScreen() {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const [tab, setTab] = useState<number>(0); // 0: Medidas, 1: Fotos
  const [date, setDate] = useState<Date>(new Date());
  const key = dateKey(date);

  const {
    measurementLogs,
    weightLogs,
    photoLogs,
    logs,
    ingredients,
    exercises,
    workoutLogs,
    setPartMeasurement,
    deletePartMeasurement,
    setDayWeight,
    deleteDayWeight,
    bodyFatLogs,
    setDayBodyFat,
    deleteDayBodyFat,
    addProgressPhoto,
    deleteProgressPhoto,
  } = useStore(useShallow((s) => ({ measurementLogs: s.measurementLogs, weightLogs: s.weightLogs, photoLogs: s.photoLogs, logs: s.logs, ingredients: s.ingredients, exercises: s.exercises, workoutLogs: s.workoutLogs, setPartMeasurement: s.setPartMeasurement, deletePartMeasurement: s.deletePartMeasurement, setDayWeight: s.setDayWeight, deleteDayWeight: s.deleteDayWeight, bodyFatLogs: s.bodyFatLogs, setDayBodyFat: s.setDayBodyFat, deleteDayBodyFat: s.deleteDayBodyFat, addProgressPhoto: s.addProgressPhoto, deleteProgressPhoto: s.deleteProgressPhoto })));

  const [isGifFullscreen, setIsGifFullscreen] = useState<boolean>(false);

  const dayMeasurements = measurementLogs[key] || {};
  const dayWeight = weightLogs[key];
  const dayBodyFat = bodyFatLogs ? bodyFatLogs[key] : undefined;
  const dayPhotos = photoLogs[key] || [];

  // Modelo del croquis: 'male' (Hombre musculoso) vs 'female' (Mujer esbelta/fit)
  const [genderModel, setGenderModel] = useState<GenderModel>('male');
  const [genderModalOpen, setGenderModalOpen] = useState(false);

  // Vista anatómica: 'front' (Frente) o 'back' (Espalda)
  const [bodyView, setBodyView] = useState<'front' | 'back'>('front');

  // Modal de peso corporal
  const [weightModalOpen, setWeightModalOpen] = useState(false);

  // Parte seleccionada para ingresar/editar medida
  const [selectedPart, setSelectedPart] = useState<BodyPartKey | null>(null);

  useEffect(() => {
    const isAnyOpen = isGifFullscreen || genderModalOpen || weightModalOpen || Boolean(selectedPart);
    useStore.getState().setModalOpen(isAnyOpen);
    return () => {
      useStore.getState().setModalOpen(false);
    };
  }, [isGifFullscreen, genderModalOpen, weightModalOpen, selectedPart]);

  // Animación de transición entre pestañas
  const tabContentFade = useRef(new Animated.Value(1)).current;
  const tabContentSlide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    tabContentFade.setValue(0);
    tabContentSlide.setValue(8);
    Animated.parallel([
      Animated.timing(tabContentFade, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tabContentSlide, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [tab]);

  // Músculo enfocado en la gráfica de crecimiento (por defecto 'chest')
  const [selectedChartPart, setSelectedChartPart] = useState<BodyPartKey>('chest');

  // Manejo de clic en parte anatómica
  const handlePartPress = (partKey: BodyPartKey) => {
    const info = BODY_PARTS_INFO[partKey];
    if (!info || !info.interactive) {
      return; // Cabeza, manos, pies no interactúan
    }
    setSelectedPart(partKey);
    // Sincronizar gráfica al músculo tocado
    setSelectedChartPart(partKey);
  };

  const isSwitchingTabRef = useRef(false);
  const handleScrollEndDrag = (event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const velocityY = event.nativeEvent.velocity?.y || 0;
    if ((offsetY < -32 || (offsetY <= 0 && velocityY < -0.28)) && !isSwitchingTabRef.current) {
      isSwitchingTabRef.current = true;
      setTab((prev) => (prev === 0 ? 1 : 0));
      setTimeout(() => {
        isSwitchingTabRef.current = false;
      }, 700);
    }
  };

  return (
    <View style={[measureStyles.rootContainer, { backgroundColor: C.bg }]}>
      <ScrollView
        onScrollEndDrag={handleScrollEndDrag}
        scrollEventThrottle={16}
        contentContainerStyle={measureStyles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={[1]}
      >
        {/* Cabecera Anime Pastel Claro */}
        <View style={measureStyles.topHeader}>
          <View>
            <View style={measureStyles.cyberTagRow}>
              <Ionicons name="sparkles" size={11} color={palette.primary} />
              <Text style={[measureStyles.cyberTagText, { color: palette.primary }]}>✦ EVOLVE // ANTROPOMETRÍA ✦</Text>
            </View>
            <Text style={[measureStyles.screenTitle, palette.isDark && { color: '#FFFFFF' }]}>Medidas</Text>
          </View>

          <View style={[measureStyles.headerBadgeMini, { borderColor: getPaletteColorWithAlpha(palette.primary, 0.25), backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08) }]}>
            <Ionicons name="body-outline" size={14} color={palette.primary} />
            <Text style={[measureStyles.headerBadgeMiniText, { color: palette.primary }]}>
              {tab === 0
                ? date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).toUpperCase()
                : 'GALERÍA'}
            </Text>
          </View>
        </View>

        {/* SELECTOR DE MODO: MEDIDAS vs FOTOS (Sticky al hacer scroll down, se oculta en pantalla completa) */}
        <View
          style={[
            measureStyles.stickyTabsContainer,
            isGifFullscreen && { opacity: 0, height: 0, paddingBottom: 0, overflow: 'hidden' },
          ]}
          pointerEvents={isGifFullscreen ? 'none' : 'auto'}
        >
          <MeasureModeSegmented value={tab} onChange={setTab} />
        </View>

        {/* CONTENIDO SEGÚN PESTAÑA */}
        <Animated.View
          style={{
            opacity: tabContentFade,
            transform: [{ translateY: tabContentSlide }],
          }}
        >
          {tab === 0 ? (
            /* ==========================================================
               PESTAÑA 1: MEDIDAS (Calendario + Croquis con Peso integrado + Lista)
            ========================================================== */
            <View style={{ marginTop: 2 }}>
              {/* Botón de Calendario (por defecto hoy) */}
              <DateSelector date={date} onChange={setDate} />

              {/* CROQUIS DEL CUERPO HUMANO TIPO ANIME (Con peso integrado en esquina inferior izquierda) */}
              <AnimeBodyMapCard
                genderModel={genderModel}
                onOpenModelSelect={() => setGenderModalOpen(true)}
                bodyView={bodyView}
                onChangeView={setBodyView}
                measurements={dayMeasurements}
                weight={dayWeight}
                bodyFat={dayBodyFat}
                onOpenWeightModal={() => setWeightModalOpen(true)}
                onSelectPart={handlePartPress}
              />

              {/* GRÁFICA INTERACTIVA DE CRECIMIENTO MUSCULAR (7D, 30D, 90D, Todo el historial) */}
              <BodyPartGrowthChartCard
                measurementLogs={measurementLogs}
                selectedPart={selectedChartPart}
                onSelectPart={setSelectedChartPart}
                onOpenEditModal={handlePartPress}
              />

              {/* LISTA DE MEDIDAS RÁPIDAS DEL DÍA (Registro Rápido) */}
              <MeasurementsSummaryGrid
                measurements={dayMeasurements}
                onSelectPart={handlePartPress}
              />
            </View>
          ) : (
            /* ==========================================================
               PESTAÑA 2: FOTOS (Progreso visual fotográfico)
            ========================================================== */
            <ProgressPhotosSection
              date={date}
              setDate={setDate}
              dayPhotos={dayPhotos}
              photoLogs={photoLogs}
              weightLogs={weightLogs}
              measurementLogs={measurementLogs}
              foodLogs={logs}
              ingredients={ingredients}
              exercises={exercises}
              workoutLogs={workoutLogs}
              isFullscreen={isGifFullscreen}
              onSetFullscreen={setIsGifFullscreen}
              onSavePhoto={(angle, uri) =>
                addProgressPhoto(key, {
                  id: uid(),
                  uri,
                  angle,
                  timestamp: date.getTime(),
                })
              }
              onDeletePhoto={(photoId) => deleteProgressPhoto(key, photoId)}
            />
          )}
        </Animated.View>
      </ScrollView>

      {/* SELECTOR MODAL DE MODELO DE CROQUIS (Hombre / Mujer) */}
      <GenderModelSelectModal
        visible={genderModalOpen}
        currentModel={genderModel}
        onSelect={(m) => {
          setGenderModel(m);
          setGenderModalOpen(false);
        }}
        onClose={() => setGenderModalOpen(false)}
      />

      {/* MODAL PARA AGREGAR / EDITAR PESO CORPORAL */}
      <WeightEditModal
        visible={weightModalOpen}
        currentWeight={dayWeight}
        currentBodyFat={dayBodyFat}
        dateKeyStr={key}
        onClose={() => setWeightModalOpen(false)}
        onSave={(w, fat) => {
          setDayWeight(key, w);
          if (fat !== undefined) {
            setDayBodyFat(key, fat);
          } else {
            deleteDayBodyFat(key);
          }
          setWeightModalOpen(false);
        }}
        onDelete={() => {
          deleteDayWeight(key);
          deleteDayBodyFat(key);
          setWeightModalOpen(false);
        }}
      />

      {/* MODAL PARA AGREGAR / EDITAR MEDIDA CORPORAL */}
      {selectedPart && (
        <MeasurementEditModal
          visible={!!selectedPart}
          partKey={selectedPart}
          currentValue={dayMeasurements[selectedPart]}
          dateKeyStr={key}
          onClose={() => setSelectedPart(null)}
          onSave={(val) => {
            setPartMeasurement(key, selectedPart, val);
            setSelectedPart(null);
          }}
          onDelete={() => {
            deletePartMeasurement(key, selectedPart);
            setSelectedPart(null);
          }}
        />
      )}
    </View>
  );
}

/* ==========================================================
   SELECTOR MAESTRO DE MODO (Medidas / Fotos)
========================================================== */
function MeasureModeSegmented({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  const options = [
    { label: 'Medidas', icon: 'body-outline' },
    { label: 'Fotos', icon: 'camera-outline' },
  ];

  const [containerWidth, setContainerWidth] = useState(0);
  const slideAnim = useRef(new Animated.Value(value)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: value,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [value]);

  const pillWidth = containerWidth > 0 ? (containerWidth - 8) / 2 : 0;
  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, pillWidth + 4],
  });

  return (
    <View
      style={[
        s.mainSegmentedContainer,
        {
          borderColor: getPaletteColorWithAlpha(palette.primary, 0.25),
          shadowColor: palette.primary,
          backgroundColor: palette.bg,
          marginBottom: 4,
        },
      ]}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      {containerWidth > 0 && (
        <Animated.View style={[s.slidingPill, { width: pillWidth, transform: [{ translateX }] }]}>
          <LinearGradient
            colors={[palette.primary, palette.secondary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s.slidingPillGradient}
          />
        </Animated.View>
      )}

      {options.map((opt, i) => {
        const active = value === i;
        return (
          <Pressable
            key={opt.label}
            onPress={() => onChange(i)}
            style={s.mainSegmentedBtn}
          >
            <Ionicons
              name={opt.icon as any}
              size={16}
              color={active ? '#FFFFFF' : palette.textSub}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                s.mainSegmentedText,
                active ? s.mainSegmentedTextActive : [s.mainSegmentedTextInactive, { color: palette.textSub }],
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ==========================================================
   TARJETA DEL CROQUIS DEL CUERPO HUMANO ANIME
========================================================== */
function AnimeBodyMapCard({
  genderModel,
  onOpenModelSelect,
  bodyView,
  onChangeView,
  measurements,
  weight,
  bodyFat,
  onOpenWeightModal,
  onSelectPart,
}: {
  genderModel: GenderModel;
  onOpenModelSelect: () => void;
  bodyView: 'front' | 'back';
  onChangeView: (v: 'front' | 'back') => void;
  measurements: DayMeasurements;
  weight?: number;
  bodyFat?: number;
  onOpenWeightModal: () => void;
  onSelectPart: (p: BodyPartKey) => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);
  const registeredCount = Object.keys(measurements).length;
  const { width: windowWidth } = useWindowDimensions();
  const currentModelDef = CROQUIS_MODELS.find((m) => m.key === genderModel) || CROQUIS_MODELS[0];
  // Escala proporcional exacta al lienzo nativo 516x1024 de las ilustraciones
  const canvasWidth = Math.round(Math.min(308, Math.max(252, windowWidth - 64)));
  const canvasHeight = Math.round(canvasWidth * (1024 / 516));

  return (
    <View style={measureStyles.croquisGlassCard}>
      {/* Orbes de fondo decorativos Anime */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={measureStyles.cardOrb1} />
        <View style={measureStyles.cardOrb2} />
      </View>

      <LinearGradient
        colors={GRADIENTS.cardGlass}
        style={measureStyles.croquisCardGradient}
      >
        {/* Encabezado: BOTÓN DE SELECT OPTION PARA ESCOGER MODELO DE CROQUIS */}
        <View style={measureStyles.croquisHeaderRow}>
          <View style={{ flex: 1, marginRight: 10 }}>
            {/* BOTÓN SELECTOR DE CROQUIS */}
            <Pressable
              onPress={onOpenModelSelect}
              style={({ pressed }) => [
                measureStyles.croquisSelectorBtn,
                {
                  borderColor: getPaletteColorWithAlpha(palette.primary, 0.45),
                  backgroundColor: palette.isDark ? 'rgba(30, 41, 59, 0.7)' : '#FFFFFF',
                  shadowColor: palette.primary,
                },
                pressed && s.btnPressed,
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <LinearGradient
                  colors={[palette.primary, palette.secondary || palette.primary]}
                  style={measureStyles.modelIconBadge}
                >
                  <Ionicons
                    name={currentModelDef.gender === 'male' ? 'barbell' : 'sparkles'}
                    size={11}
                    color="#FFFFFF"
                  />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[measureStyles.croquisSelectorTitle, palette.isDark && { color: '#FFFFFF' }]} numberOfLines={1}>
                    {currentModelDef.title}
                  </Text>
                  <Text style={[measureStyles.croquisSelectorHint, { color: palette.primary }]}>
                    Cambiar silueta anime ▾
                  </Text>
                </View>
              </View>
              <Ionicons name="swap-horizontal" size={16} color={palette.primary} />
            </Pressable>
          </View>

          {/* Badge de progreso de medidas */}
          <View
            style={[
              measureStyles.measureProgressBadge,
              {
                borderColor: getPaletteColorWithAlpha(palette.primary, 0.35),
                backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
              },
            ]}
          >
            <Text style={[measureStyles.measureProgressText, { color: palette.primary }]}>
              {registeredCount} / 12
            </Text>
            <Text style={[measureStyles.measureProgressSub, { color: palette.textSub }]}>REGISTRADAS</Text>
          </View>
        </View>

        {/* SELECTOR VISTA FRONTAL / POSTERIOR */}
        <View style={[measureStyles.viewToggleContainer, { borderColor: getPaletteColorWithAlpha(palette.primary, 0.25) }]}>
          <Pressable
            onPress={() => onChangeView('front')}
            style={[
              measureStyles.viewToggleBtn,
              bodyView === 'front' && {
                backgroundColor: palette.primary,
                shadowColor: palette.primary,
              },
            ]}
          >
            <Ionicons
              name="person-outline"
              size={13}
              color={bodyView === 'front' ? '#FFFFFF' : palette.textSub}
            />
            <Text
              style={[
                measureStyles.viewToggleText,
                { color: bodyView === 'front' ? '#FFFFFF' : palette.textSub },
              ]}
            >
              Vista Frontal
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onChangeView('back')}
            style={[
              measureStyles.viewToggleBtn,
              bodyView === 'back' && {
                backgroundColor: palette.primary,
                shadowColor: palette.primary,
              },
            ]}
          >
            <Ionicons
              name="refresh-outline"
              size={13}
              color={bodyView === 'back' ? '#FFFFFF' : palette.textSub}
            />
            <Text
              style={[
                measureStyles.viewToggleText,
                { color: bodyView === 'back' ? '#FFFFFF' : palette.textSub },
              ]}
            >
              Vista Posterior
            </Text>
          </Pressable>
        </View>

        {/* LIENZO SVG: SILUETA ANIME DEL CUERPO HUMANO CON BURBUJAS Y PESO INTEGRADO */}
        <View style={measureStyles.bodySvgCanvasWrapper}>
          <View style={[measureStyles.svgStageBox, { width: canvasWidth, height: canvasHeight }]}>
            <AnimeBodyVector
              genderModel={genderModel}
              view={bodyView}
              measurements={measurements}
              onSelectPart={onSelectPart}
              width={canvasWidth}
              height={canvasHeight}
            />

            {/* BURBUJAS FLOTANTES DE MEDIDA (Alineadas proporcionalmente sin tapar músculos) */}
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              {bodyView === 'front' ? (
                <>
                  {/* 1. Pecho */}
                  <BodyMeasureBubble
                    label="Pecho"
                    value={measurements.chest}
                    top={Math.round(canvasHeight * 0.092)}
                    left={7}
                    onPress={() => onSelectPart('chest')}
                  />

                  {/* 2. Brazo Derecho */}
                  <BodyMeasureBubble
                    label="Brazo D"
                    value={measurements.right_arm}
                    top={Math.round(canvasHeight * 0.190)}
                    left={6}
                    onPress={() => onSelectPart('right_arm')}
                  />

                  {/* 3. Brazo Izquierdo */}
                  <BodyMeasureBubble
                    label="Brazo I"
                    value={measurements.left_arm}
                    top={Math.round(canvasHeight * 0.190)}
                    right={6}
                    onPress={() => onSelectPart('left_arm')}
                  />

                  {/* 4. Cintura */}
                  <BodyMeasureBubble
                    label="Cintura"
                    value={measurements.waist}
                    top={Math.round(canvasHeight * 0.355)}
                    right={6}
                    onPress={() => onSelectPart('waist')}
                  />

                  {/* 5. Muslo Derecho */}
                  <BodyMeasureBubble
                    label="Muslo D"
                    value={measurements.right_thigh}
                    top={Math.round(canvasHeight * 0.588)}
                    left={6}
                    onPress={() => onSelectPart('right_thigh')}
                  />

                  {/* 6. Muslo Izquierdo */}
                  <BodyMeasureBubble
                    label="Muslo I"
                    value={measurements.left_thigh}
                    top={Math.round(canvasHeight * 0.588)}
                    right={6}
                    onPress={() => onSelectPart('left_thigh')}
                  />
                </>
              ) : (
                <>
                  {/* 1. Espalda */}
                  <BodyMeasureBubble
                    label="Espalda"
                    value={measurements.back}
                    top={Math.round(canvasHeight * 0.092)}
                    left={7}
                    onPress={() => onSelectPart('back')}
                  />

                  {/* 2. Antebrazo Derecho */}
                  <BodyMeasureBubble
                    label="Antebrazo D"
                    value={measurements.right_forearm}
                    top={Math.round(canvasHeight * 0.215)}
                    left={6}
                    onPress={() => onSelectPart('right_forearm')}
                  />

                  {/* 3. Antebrazo Izquierdo */}
                  <BodyMeasureBubble
                    label="Antebrazo I"
                    value={measurements.left_forearm}
                    top={Math.round(canvasHeight * 0.215)}
                    right={6}
                    onPress={() => onSelectPart('left_forearm')}
                  />

                  {/* 4. Glúteos */}
                  <BodyMeasureBubble
                    label="Glúteos"
                    value={measurements.glutes}
                    top={Math.round(canvasHeight * 0.578)}
                    right={6}
                    onPress={() => onSelectPart('glutes')}
                  />

                  {/* 5. Gemelo Derecho (Pantorrilla D) */}
                  <BodyMeasureBubble
                    label="Gemelo D"
                    value={measurements.right_calf}
                    top={Math.round(canvasHeight * 0.742)}
                    left={6}
                    onPress={() => onSelectPart('right_calf')}
                  />

                  {/* 6. Gemelo Izquierdo (Pantorrilla I) */}
                  <BodyMeasureBubble
                    label="Gemelo I"
                    value={measurements.left_calf}
                    top={Math.round(canvasHeight * 0.742)}
                    right={6}
                    onPress={() => onSelectPart('left_calf')}
                  />
                </>
              )}

              {/* WIDGET DE PESO INTEGRADO EN LA ESQUINA INFERIOR IZQUIERDA DEL CROQUIS */}
              <Pressable
                onPress={onOpenWeightModal}
                style={({ pressed }) => [
                  measureStyles.integratedWeightWidget,
                  {
                    borderColor: getPaletteColorWithAlpha(palette.primary, 0.6),
                    shadowColor: palette.primary,
                    backgroundColor: palette.isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
                  },
                  pressed && s.btnPressed,
                ]}
              >
                <View style={[measureStyles.integratedWeightIconCircle, { backgroundColor: palette.primary }]}>
                  <Ionicons name="scale-outline" size={14} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={[measureStyles.integratedWeightTag, { color: palette.primary }]}>PESO & GRASA</Text>
                  <Text style={[measureStyles.integratedWeightValue, { color: palette.text }]}>
                    {weight !== undefined && weight > 0
                      ? `${weight} kg${bodyFat !== undefined && bodyFat > 0 ? ` · ${bodyFat}%` : ''}`
                      : '+ Añadir'}
                  </Text>
                </View>
                <Ionicons name="pencil-outline" size={11} color={palette.primary} style={{ marginLeft: 3 }} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Leyenda interactiva inferior */}
        <View style={measureStyles.croquisLegendRow}>
          <View style={measureStyles.legendItem}>
            <View style={[measureStyles.legendDot, { backgroundColor: palette.primary }]} />
            <Text style={measureStyles.legendLabel}>Medido</Text>
          </View>
          <View style={measureStyles.legendItem}>
            <View style={[measureStyles.legendDot, { backgroundColor: 'rgba(15, 23, 42, 0.72)', borderColor: palette.textSub, borderWidth: 1.2 }]} />
            <Text style={measureStyles.legendLabel}>Por medir (Área oscura)</Text>
          </View>
          <View style={measureStyles.legendItem}>
            <View style={[measureStyles.legendDot, { backgroundColor: 'rgba(203, 213, 225, 0.4)' }]} />
            <Text style={measureStyles.legendLabel}>Fijo</Text>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

/* ==========================================================
   BURBUJA FLOTANTE INTERACTIVA DE MEDIDA (SIEMPRE VISIBLE)
========================================================== */
function BodyMeasureBubble({
  label,
  value,
  top,
  left,
  right,
  onPress,
}: {
  label: string;
  value?: number;
  top: number;
  left?: number;
  right?: number;
  onPress: () => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);
  const hasVal = value !== undefined && value > 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        measureStyles.floatingBubbleContainer,
        { top },
        left !== undefined && { left },
        right !== undefined && { right },
        pressed && s.btnPressed,
      ]}
    >
      <View
        style={[
          measureStyles.floatingBubbleBadge,
          hasVal
            ? {
                backgroundColor: palette.isDark ? 'rgba(30, 18, 56, 0.9)' : 'rgba(255, 255, 255, 0.95)',
                borderWidth: 1.5,
                borderColor: palette.primary,
                shadowColor: palette.primary,
                shadowOpacity: 0.35,
                shadowRadius: 6,
                elevation: 4,
              }
            : {
                backgroundColor: 'rgba(15, 23, 42, 0.72)',
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: getPaletteColorWithAlpha(palette.primary, 0.45),
              },
        ]}
      >
        <Text
          style={[
            measureStyles.floatingBubbleLabel,
            hasVal ? { color: palette.text, fontWeight: '800' } : { color: 'rgba(226, 232, 240, 0.92)' },
          ]}
        >
          {label}
        </Text>
        <Text
          style={[
            measureStyles.floatingBubbleValue,
            hasVal ? { color: palette.primary } : { color: getPaletteColorWithAlpha(palette.primary, 0.8) },
          ]}
        >
          {hasVal ? `${value} cm` : '+'}
        </Text>
      </View>
    </Pressable>
  );
}

/* ==========================================================
   MODAL DE SELECCIÓN DE MODELO DE CROQUIS
========================================================== */
function GenderModelSelectModal({
  visible,
  currentModel,
  onSelect,
  onClose,
}: {
  visible: boolean;
  currentModel: GenderModel;
  onSelect: (m: GenderModel) => void;
  onClose: () => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={measureStyles.modalBackdropOverlay} onPress={onClose}>
        <Pressable style={measureStyles.selectModelCard} onPress={(e) => e.stopPropagation()}>
          <View style={measureStyles.selectModelHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="body" size={18} color={palette.primary} />
              <Text style={measureStyles.selectModelTitle}>Escoge tu Croquis Anime</Text>
            </View>
            <Pressable onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={20} color={C.sub} />
            </Pressable>
          </View>

          <Text style={measureStyles.selectModelDescription}>
            Selecciona el modelo anatómico estilizado que mejor represente tus objetivos físicos:
          </Text>

          <ScrollView
            style={{ maxHeight: 440, marginTop: 10 }}
            contentContainerStyle={{ gap: 12, paddingVertical: 10, paddingHorizontal: 4 }}
            showsVerticalScrollIndicator={false}
          >
            {CROQUIS_MODELS.map((m) => {
              const active = currentModel === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => onSelect(m.key)}
                  style={({ pressed }) => [
                    measureStyles.modelOptionBtn,
                    active && {
                      borderColor: palette.primary,
                      backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                      shadowColor: palette.primary,
                      shadowOpacity: 0.16,
                      shadowRadius: 8,
                      elevation: 3,
                    },
                    pressed && s.btnPressed,
                  ]}
                >
                  {/* BADGE "ACTIVO" EN LA ESQUINA SUPERIOR DERECHA SOBRESALIENDO */}
                  {active && (
                    <View style={[measureStyles.activeModelTag, { backgroundColor: palette.primary }]}>
                      <Text style={measureStyles.activeModelTagText}>ACTIVO</Text>
                    </View>
                  )}

                  {/* PREVISUALIZACIÓN DE FRENTE DEL CROQUIS (CABEZA COMPLETA VISIBLE) */}
                  <View
                    style={[
                      measureStyles.modelOptionPreviewWrap,
                      active && { borderColor: palette.primary },
                    ]}
                  >
                    <Image
                      source={m.thumbImage}
                      style={measureStyles.modelOptionPreviewImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                      <Text style={measureStyles.modelOptionTitle} numberOfLines={1}>{m.title}</Text>
                    </View>
                    <Text style={measureStyles.modelOptionSubtitle} numberOfLines={2}>{m.subtitle}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ==========================================================
   CROQUIS ANIME CYBER-HUD: ILUSTRACIONES 516x1024 CON ZONAS
   CLICABLES PROPORCIONALES AL CUERPO Y LÍNEAS GUÍA HUD
========================================================== */
function AnimeBodyVector({
  genderModel,
  view,
  measurements,
  onSelectPart,
  width,
  height,
}: {
  genderModel: GenderModel;
  view: 'front' | 'back';
  measurements: DayMeasurements;
  onSelectPart: (p: BodyPartKey) => void;
  width: number;
  height: number;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  const modelDef = CROQUIS_MODELS.find((m) => m.key === genderModel) || CROQUIS_MODELS[0];
  const imageSource = view === 'front' ? modelDef.frontImage : modelDef.backImage;
  const isMale = modelDef.gender === 'male';

  // Renderiza área anatómica proporcional (516x1024) únicamente si corresponde a la vista activa (Frontal o Posterior)
  const renderMuscleTarget = (
    partKey: BodyPartKey,
    d: string,
    centerX: number,
    centerY: number,
    isPrimaryForView: boolean
  ) => {
    if (!isPrimaryForView) return null;

    const val = measurements[partKey];
    const isMeasured = val !== undefined && val > 0;

    // Si tiene medida: brillo neón de la paleta activa; si NO tiene valor definido: área oscura/opaca claramente visible
    const pathFill = isMeasured
      ? getPaletteColorWithAlpha(palette.primary, 0.32)
      : 'rgba(15, 23, 42, 0.56)';

    const pathStroke = isMeasured
      ? palette.primary
      : 'rgba(148, 163, 184, 0.82)';

    const pathStrokeWidth = isMeasured ? 2.6 : 1.8;

    return (
      <G key={`${view}_${partKey}`}>
        {isMeasured && (
          <Path
            d={d}
            fill="none"
            stroke={getPaletteColorWithAlpha(palette.primary, 0.35)}
            strokeWidth={7}
            strokeLinejoin="round"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        <Path
          d={d}
          onPress={() => onSelectPart(partKey)}
          fill={pathFill}
          stroke={pathStroke}
          strokeWidth={pathStrokeWidth}
          strokeDasharray={!isMeasured ? '6,4' : undefined}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <G pointerEvents="none">
          <Circle
            cx={centerX}
            cy={centerY}
            r={isMeasured ? 11 : 9}
            fill={isMeasured ? getPaletteColorWithAlpha(palette.primary, 0.35) : 'rgba(15, 23, 42, 0.72)'}
            stroke={isMeasured ? 'none' : 'rgba(148, 163, 184, 0.75)'}
            strokeWidth={isMeasured ? 0 : 1.2}
          />
          <Circle
            cx={centerX}
            cy={centerY}
            r={isMeasured ? 5.5 : 3.8}
            fill={isMeasured ? palette.primary : 'rgba(226, 232, 240, 0.88)'}
            stroke={isMeasured ? '#FFFFFF' : 'rgba(15, 23, 42, 0.9)'}
            strokeWidth={1.5}
          />
        </G>
      </G>
    );
  };

  // Línea guía estilo escáner HUD desde la burbuja hasta el músculo (no intercepta toques)
  const renderHudCallout = (partKey: BodyPartKey, d: string) => {
    const val = measurements[partKey];
    const active = val !== undefined && val > 0;
    return (
      <Path
        key={`hud_${partKey}`}
        d={d}
        fill="none"
        stroke={active ? getPaletteColorWithAlpha(palette.primary, 0.85) : 'rgba(226, 232, 240, 0.42)'}
        strokeWidth={active ? 2 : 1.4}
        strokeDasharray={active ? undefined : '4,4'}
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />
    );
  };

  return (
    <View
      style={[
        measureStyles.svgContainer,
        {
          width,
          height,
          borderColor: getPaletteColorWithAlpha(palette.primary, 0.45),
          shadowColor: palette.primary,
        },
      ]}
    >
      {/* 1. Ilustración Anime Cyber-HUD 516x1024 en proporción 1:1 exacta */}
      <Image
        source={imageSource}
        style={[measureStyles.croquisIllustrationImage, { width, height }]}
        resizeMode="stretch"
        fadeDuration={0}
      />

      {/* 2. Capa Interactiva SVG 516x1024 perfectamente sincronizada con la imagen */}
      <Svg
        width={width}
        height={height}
        viewBox="0 0 516 1024"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        {/* Marco HUD sutil para unificar estética sci-fi en modelo femenino */}
        {!isMale && (
          <G pointerEvents="none">
            <Path
              d="M 16 150 L 16 32 L 34 14 L 180 14 M 336 14 L 482 14 L 500 32 L 500 150 M 16 874 L 16 992 L 34 1010 L 180 1010 M 336 1010 L 482 1010 L 500 992 L 500 874"
              fill="none"
              stroke="rgba(226, 232, 240, 0.38)"
              strokeWidth={1.6}
            />
          </G>
        )}

        {/* ========================================================
            VISTA FRONTAL (FRENTE)
        ======================================================== */}
        {view === 'front' && (
          <G>
            {isMale ? (
              <>
                {renderMuscleTarget('chest', 'M 263 192 Q 306 198 352 222 Q 360 260 354 316 Q 310 334 263 312 Q 216 334 172 316 Q 166 260 174 222 Q 220 198 263 192 Z', 263, 260, true)}
                {renderMuscleTarget('waist', 'M 172 316 Q 216 334 263 312 Q 310 334 354 316 Q 344 380 342 410 Q 346 455 358 518 Q 312 524 263 530 Q 214 524 168 518 Q 180 455 184 410 Q 182 380 172 316 Z', 263, 415, true)}
                {renderMuscleTarget('right_arm', 'M 174 222 Q 138 224 120 258 Q 112 310 106 372 L 154 372 Q 156 335 172 316 Z', 134, 292, true)}
                {renderMuscleTarget('left_arm', 'M 352 222 Q 388 224 406 258 Q 414 310 420 372 L 372 372 Q 370 335 354 316 Z', 392, 292, true)}
                {renderMuscleTarget('right_thigh', 'M 168 518 Q 150 580 146 640 Q 146 690 152 735 L 220 735 Q 234 690 248 640 Q 256 585 261 530 Q 214 524 168 518 Z', 198, 630, true)}
                {renderMuscleTarget('left_thigh', 'M 265 530 Q 312 524 358 518 Q 376 580 380 640 Q 380 690 374 735 L 306 735 Q 292 690 278 640 Q 270 585 265 530 Z', 328, 630, true)}
                {renderMuscleTarget('right_forearm', 'M 96 372 L 156 372 Q 146 425 124 480 L 80 480 Q 76 430 96 372 Z', 114, 426, false)}
                {renderMuscleTarget('left_forearm', 'M 370 372 L 430 372 Q 450 430 446 480 L 402 480 Q 380 425 370 372 Z', 412, 426, false)}
                {renderMuscleTarget('right_calf', 'M 152 746 L 220 746 Q 214 800 206 855 Q 196 895 186 925 L 142 925 Q 136 890 136 845 Q 138 790 152 746 Z', 174, 835, false)}
                {renderMuscleTarget('left_calf', 'M 306 746 L 374 746 Q 388 790 390 845 Q 390 890 384 925 L 340 925 Q 330 895 320 855 Q 312 800 306 746 Z', 352, 835, false)}
                {/* Líneas guía HUD (Hombre Frontal) */}
                {renderHudCallout('chest', 'M 102 120 L 152 120 L 263 260')}
                {renderHudCallout('right_arm', 'M 100 228 L 134 292')}
                {renderHudCallout('left_arm', 'M 416 228 L 392 292')}
                {renderHudCallout('waist', 'M 412 390 L 263 415')}
                {renderHudCallout('right_thigh', 'M 104 628 L 198 630')}
                {renderHudCallout('left_thigh', 'M 412 628 L 328 630')}
              </>
            ) : (
              <>
                {renderMuscleTarget('chest', 'M 263 195 Q 306 200 348 225 Q 358 270 350 326 Q 310 342 263 316 Q 216 342 176 326 Q 168 270 178 225 Q 220 200 263 195 Z', 263, 266, true)}
                {renderMuscleTarget('waist', 'M 176 326 Q 216 342 263 316 Q 310 342 350 326 Q 338 380 336 410 Q 344 460 364 518 Q 314 524 263 530 Q 212 524 162 518 Q 182 460 190 410 Q 188 380 176 326 Z', 263, 420, true)}
                {renderMuscleTarget('right_arm', 'M 178 225 Q 142 226 126 258 Q 118 310 112 372 L 154 372 Q 158 340 176 326 Z', 136, 292, true)}
                {renderMuscleTarget('left_arm', 'M 348 225 Q 384 226 400 258 Q 408 310 414 372 L 372 372 Q 368 340 350 326 Z', 390, 292, true)}
                {renderMuscleTarget('right_thigh', 'M 162 518 Q 146 580 144 640 Q 144 690 150 735 L 220 735 Q 234 690 248 640 Q 256 585 261 530 Q 212 524 162 518 Z', 196, 630, true)}
                {renderMuscleTarget('left_thigh', 'M 265 530 Q 314 524 364 518 Q 380 580 382 640 Q 382 690 376 735 L 306 735 Q 292 690 278 640 Q 270 585 265 530 Z', 330, 630, true)}
                {renderMuscleTarget('right_forearm', 'M 102 372 L 156 372 Q 146 425 126 480 L 84 480 Q 82 430 102 372 Z', 116, 426, false)}
                {renderMuscleTarget('left_forearm', 'M 370 372 L 424 372 Q 444 430 442 480 L 400 480 Q 380 425 370 372 Z', 410, 426, false)}
                {renderMuscleTarget('right_calf', 'M 150 746 L 220 746 Q 214 800 206 855 Q 196 895 186 925 L 142 925 Q 136 890 136 845 Q 138 790 150 746 Z', 174, 835, false)}
                {renderMuscleTarget('left_calf', 'M 306 746 L 376 746 Q 388 790 390 845 Q 390 890 384 925 L 340 925 Q 330 895 320 855 Q 312 800 306 746 Z', 352, 835, false)}
                {/* Líneas guía HUD (Mujer Frontal) */}
                {renderHudCallout('chest', 'M 102 120 L 152 120 L 263 266')}
                {renderHudCallout('right_arm', 'M 100 228 L 136 292')}
                {renderHudCallout('left_arm', 'M 416 228 L 390 292')}
                {renderHudCallout('waist', 'M 412 390 L 263 420')}
                {renderHudCallout('right_thigh', 'M 104 628 L 196 630')}
                {renderHudCallout('left_thigh', 'M 412 628 L 330 630')}
              </>
            )}
          </G>
        )}

        {/* ========================================================
            VISTA POSTERIOR (ESPALDA)
        ======================================================== */}
        {view === 'back' && (
          <G>
            {isMale ? (
              <>
                {renderMuscleTarget('back', 'M 263 188 Q 310 198 358 220 Q 368 275 360 335 Q 348 390 340 432 Q 263 438 186 432 Q 178 390 166 335 Q 158 275 168 220 Q 216 198 263 188 Z', 263, 312, true)}
                {renderMuscleTarget('glutes', 'M 186 432 Q 263 438 340 432 Q 358 470 360 515 Q 358 555 350 572 Q 312 586 263 566 Q 214 586 176 572 Q 168 555 166 515 Q 168 470 186 432 Z', 263, 502, true)}
                {renderMuscleTarget('right_arm', 'M 168 220 Q 138 224 120 258 Q 112 310 106 372 L 154 372 Q 156 335 166 315 Q 162 270 168 220 Z', 134, 292, false)}
                {renderMuscleTarget('left_arm', 'M 358 220 Q 388 224 406 258 Q 414 310 420 372 L 372 372 Q 370 335 360 315 Q 364 270 358 220 Z', 392, 292, false)}
                {renderMuscleTarget('right_thigh', 'M 176 572 Q 214 586 261 566 Q 252 620 242 670 Q 230 710 220 746 L 152 746 Q 146 710 146 670 Q 150 620 162 578 Q 169 574 176 572 Z', 198, 655, false)}
                {renderMuscleTarget('left_thigh', 'M 265 566 Q 312 586 350 572 Q 357 574 364 578 Q 376 620 380 670 Q 380 710 374 746 L 306 746 Q 296 710 284 670 Q 274 620 265 566 Z', 328, 655, false)}
                {renderMuscleTarget('right_forearm', 'M 106 372 L 154 372 Q 146 426 130 482 L 82 482 Q 78 430 106 372 Z', 110, 430, true)}
                {renderMuscleTarget('left_forearm', 'M 372 372 L 420 372 Q 448 430 444 482 L 396 482 Q 380 426 372 372 Z', 416, 430, true)}
                {renderMuscleTarget('right_calf', 'M 152 746 L 220 746 Q 214 800 206 855 Q 196 895 186 925 L 142 925 Q 136 890 136 845 Q 138 790 152 746 Z', 174, 835, true)}
                {renderMuscleTarget('left_calf', 'M 306 746 L 374 746 Q 388 790 390 845 Q 390 890 384 925 L 340 925 Q 330 895 320 855 Q 312 800 306 746 Z', 352, 835, true)}
                {/* Líneas guía HUD (Hombre Posterior) */}
                {renderHudCallout('back', 'M 104 120 L 154 120 L 263 312')}
                {renderHudCallout('right_forearm', 'M 52 272 L 52 430 L 110 430')}
                {renderHudCallout('left_forearm', 'M 464 272 L 464 430 L 416 430')}
                {renderHudCallout('glutes', 'M 412 618 L 368 618 L 263 502')}
                {renderHudCallout('right_calf', 'M 108 786 L 174 835')}
                {renderHudCallout('left_calf', 'M 408 786 L 352 835')}
              </>
            ) : (
              <>
                {renderMuscleTarget('back', 'M 263 192 Q 308 202 354 224 Q 362 275 352 335 Q 340 390 334 432 Q 263 438 192 432 Q 186 390 174 335 Q 164 275 172 224 Q 218 202 263 192 Z', 263, 315, true)}
                {renderMuscleTarget('glutes', 'M 192 432 Q 263 438 334 432 Q 366 470 368 515 Q 366 558 354 574 Q 314 590 263 568 Q 212 590 172 574 Q 160 558 158 515 Q 160 470 192 432 Z', 263, 506, true)}
                {renderMuscleTarget('right_arm', 'M 172 224 Q 142 226 126 258 Q 118 310 112 372 L 154 372 Q 158 340 170 325 Q 166 270 172 224 Z', 136, 292, false)}
                {renderMuscleTarget('left_arm', 'M 354 224 Q 384 226 400 258 Q 408 310 414 372 L 372 372 Q 368 340 356 325 Q 360 270 354 224 Z', 390, 292, false)}
                {renderMuscleTarget('right_thigh', 'M 172 574 Q 212 590 261 568 Q 254 620 244 670 Q 232 710 220 746 L 150 746 Q 146 710 146 670 Q 150 620 160 580 Q 166 576 172 574 Z', 196, 655, false)}
                {renderMuscleTarget('left_thigh', 'M 265 568 Q 314 590 354 574 Q 360 576 366 580 Q 376 620 380 670 Q 380 710 376 746 L 306 746 Q 294 710 282 670 Q 272 620 265 568 Z', 330, 655, false)}
                {renderMuscleTarget('right_forearm', 'M 112 372 L 154 372 Q 146 426 132 482 L 86 482 Q 82 430 112 372 Z', 114, 430, true)}
                {renderMuscleTarget('left_forearm', 'M 372 372 L 414 372 Q 444 430 440 482 L 394 482 Q 380 426 372 372 Z', 412, 430, true)}
                {renderMuscleTarget('right_calf', 'M 150 746 L 220 746 Q 214 800 206 855 Q 196 895 186 925 L 142 925 Q 136 890 136 845 Q 138 790 150 746 Z', 174, 835, true)}
                {renderMuscleTarget('left_calf', 'M 306 746 L 376 746 Q 388 790 390 845 Q 390 890 384 925 L 340 925 Q 330 895 320 855 Q 312 800 306 746 Z', 352, 835, true)}
                {/* Líneas guía HUD (Mujer Posterior) */}
                {renderHudCallout('back', 'M 104 120 L 154 120 L 263 315')}
                {renderHudCallout('right_forearm', 'M 52 272 L 52 430 L 114 430')}
                {renderHudCallout('left_forearm', 'M 464 272 L 464 430 L 412 430')}
                {renderHudCallout('glutes', 'M 412 618 L 368 618 L 263 506')}
                {renderHudCallout('right_calf', 'M 108 786 L 174 835')}
                {renderHudCallout('left_calf', 'M 408 786 L 352 835')}
              </>
            )}
          </G>
        )}
      </Svg>
    </View>
  );
}

/* ==========================================================
   GRÁFICA INTERACTIVA DE CRECIMIENTO MUSCULAR
   (7 DÍAS, 30 DÍAS, 90 DÍAS, TODO EL HISTORIAL)
========================================================== */
type TimeFilterRange = '7D' | '30D' | '90D' | 'ALL';

const TIME_FILTER_OPTIONS: { key: TimeFilterRange; label: string; shortLabel: string }[] = [
  { key: '7D', label: 'Últimos 7 días', shortLabel: 'Últimos 7 días' },
  { key: '30D', label: 'Últimos 30 días', shortLabel: 'Últimos 30 días' },
  { key: '90D', label: 'Últimos 90 días', shortLabel: 'Últimos 90 días' },
  { key: 'ALL', label: 'Todo el historial', shortLabel: 'Todo el historial' },
];

const CHARTABLE_PARTS: BodyPartKey[] = [
  'chest',
  'back',
  'right_arm',
  'left_arm',
  'right_forearm',
  'left_forearm',
  'waist',
  'glutes',
  'right_thigh',
  'left_thigh',
  'right_calf',
  'left_calf',
];

function BodyPartGrowthChartCard({
  measurementLogs,
  selectedPart,
  onSelectPart,
  onOpenEditModal,
}: {
  measurementLogs: Record<string, DayMeasurements>;
  selectedPart: BodyPartKey;
  onSelectPart: (p: BodyPartKey) => void;
  onOpenEditModal: (p: BodyPartKey) => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);
  const [timeFilter, setTimeFilter] = useState<TimeFilterRange>('ALL');
  const [timeDropdownOpen, setTimeDropdownOpen] = useState(false);
  const { width: screenWidth } = useWindowDimensions();
  const chartWidth = Math.max(260, Math.min(360, screenWidth - 64));
  const chartHeight = 155;
  const paddingX = 26;
  const paddingY = 28;

  const partInfo = BODY_PARTS_INFO[selectedPart] || BODY_PARTS_INFO.chest;

  // Filtrado y ordenación cronológica de mediciones para el músculo seleccionado
  const points = React.useMemo(() => {
    const allDates = Object.keys(measurementLogs).sort();
    const now = Date.now();
    let cutoff = 0;
    if (timeFilter === '7D') cutoff = now - 7 * 86400000;
    else if (timeFilter === '30D') cutoff = now - 30 * 86400000;
    else if (timeFilter === '90D') cutoff = now - 90 * 86400000;

    const list: { dateStr: string; val: number; timestamp: number }[] = [];
    for (const dStr of allDates) {
      const day = measurementLogs[dStr];
      if (!day) continue;
      const v = day[selectedPart];
      if (typeof v === 'number' && v > 0) {
        const [y, m, d] = dStr.split('-').map(Number);
        const t = new Date(y, m - 1, d).getTime();
        if (timeFilter === 'ALL' || t >= cutoff) {
          list.push({ dateStr: dStr, val: v, timestamp: t });
        }
      }
    }
    return list;
  }, [measurementLogs, selectedPart, timeFilter]);

  // Cálculos estadísticos de progresión
  const hasData = points.length > 0;
  const initialVal = hasData ? points[0].val : 0;
  const latestVal = hasData ? points[points.length - 1].val : 0;
  const delta = hasData ? +(latestVal - initialVal).toFixed(1) : 0;
  const allVals = points.map((p) => p.val);
  const minVal = hasData ? Math.min(...allVals) : 0;
  const maxVal = hasData ? Math.max(...allVals) : 0;

  // Geometría del trazado SVG
  const plotMin = maxVal === minVal ? minVal - 1 : minVal;
  const range = maxVal - minVal === 0 ? 2 : maxVal - minVal;

  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  useEffect(() => {
    if (points.length > 0) {
      setActivePointIndex(points.length - 1);
    } else {
      setActivePointIndex(null);
    }
  }, [points.length, selectedPart, timeFilter]);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? chartWidth / 2
        : paddingX + (idx / (points.length - 1)) * (chartWidth - paddingX * 2);
    const y =
      chartHeight - paddingY - ((p.val - plotMin) / range) * (chartHeight - paddingY * 2);
    return {
      x,
      y,
      val: p.val,
      dateLabel: (() => {
        const [, m, d] = p.dateStr.split('-');
        const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
        return `${parseInt(d, 10)} ${monthNames[parseInt(m, 10) - 1] || ''}`;
      })(),
    };
  });

  const safeActiveIdx =
    activePointIndex !== null && activePointIndex >= 0 && activePointIndex < coords.length
      ? activePointIndex
      : coords.length > 0
      ? coords.length - 1
      : null;

  // Fechas muestreadas de manera uniforme (máximo 4 a 5 fechas para evitar solapamientos)
  const sampledDateIndices = React.useMemo(() => {
    if (coords.length <= 5) {
      return coords.map((_, i) => i);
    }
    const count = 4;
    const step = (coords.length - 1) / (count - 1);
    const indices: number[] = [];
    for (let i = 0; i < count; i++) {
      indices.push(Math.round(i * step));
    }
    return Array.from(new Set(indices));
  }, [coords.length]);

  let curvePathD = '';
  let fillPathD = '';
  if (coords.length >= 2) {
    curvePathD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cpX = prev.x + (curr.x - prev.x) / 2;
      curvePathD += ` C ${cpX} ${prev.y}, ${cpX} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    fillPathD = `${curvePathD} L ${coords[coords.length - 1].x} ${chartHeight - 14} L ${coords[0].x} ${chartHeight - 14} Z`;
  }

  // Interpretación del delta: para cintura la reducción suele ser el objetivo
  const isWaist = selectedPart === 'waist';
  const isPositiveGrowth = delta > 0;
  const isFavorable = isWaist ? delta <= 0 : delta >= 0;

  const activeTimeOption =
    TIME_FILTER_OPTIONS.find((o) => o.key === timeFilter) || TIME_FILTER_OPTIONS[3];

  return (
    <View style={measureStyles.growthChartCard}>
      {/* Fondo con glassmorphism suave */}
      <LinearGradient colors={GRADIENTS.cardGlass} style={measureStyles.growthChartGradient}>
        {/* Cabecera: Título + Botón Dropdown de Rango de Tiempo */}
        <View style={[measureStyles.chartHeaderRow, { zIndex: 40 }]}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <View style={measureStyles.chartTagBadge}>
              <Ionicons name="trending-up-outline" size={12} color={palette.primary} />
              <Text style={[measureStyles.chartTagText, { color: palette.primary }]}>✦ EVOLUCIÓN MUSCULAR ✦</Text>
            </View>
            <Text style={[measureStyles.chartTitle, palette.isDark && { color: '#FFFFFF' }]}>Gráfica de Crecimiento</Text>
          </View>

          {/* Botón Dropdown de Selección de Tiempo */}
          <View style={measureStyles.timeDropdownWrapper}>
            <Pressable
              onPress={() => setTimeDropdownOpen((prev) => !prev)}
              style={({ pressed }) => [
                measureStyles.timeDropdownBtn,
                { borderColor: getPaletteColorWithAlpha(palette.primary, 0.35) },
                timeDropdownOpen && {
                  borderColor: palette.primary,
                  backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                },
                pressed && s.btnPressed,
              ]}
            >
              <Ionicons name="calendar-outline" size={13} color={palette.primary} />
              <Text
                style={[measureStyles.timeDropdownBtnText, { color: palette.primary }]}
                numberOfLines={1}
              >
                {activeTimeOption.shortLabel}
              </Text>
              <Ionicons
                name={timeDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={palette.primary}
              />
            </Pressable>

            {timeDropdownOpen && (
              <View
                style={[
                  measureStyles.timeDropdownMenu,
                  { borderColor: getPaletteColorWithAlpha(palette.primary, 0.35) },
                ]}
              >
                {TIME_FILTER_OPTIONS.map((tf) => {
                  const active = timeFilter === tf.key;
                  return (
                    <Pressable
                      key={tf.key}
                      onPress={() => {
                        setTimeFilter(tf.key);
                        setTimeDropdownOpen(false);
                      }}
                      style={({ pressed }) => [
                        measureStyles.timeDropdownOption,
                        active && {
                          backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                        },
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <Text
                        style={[
                          measureStyles.timeDropdownOptionText,
                          active && { color: palette.primary, fontWeight: '800' },
                        ]}
                      >
                        {tf.label}
                      </Text>
                      {active && (
                        <Ionicons name="checkmark-circle" size={15} color={palette.primary} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* SELECTOR HORIZONTAL DE MÚSCULOS */}
        <View style={{ marginTop: 12, marginBottom: 14 }}>
          <Text style={measureStyles.selectorSectionHint}>
            SELECCIONA EL MÚSCULO A GRAFICAR:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={measureStyles.muscleSelectorScroll}
          >
            {CHARTABLE_PARTS.map((pKey) => {
              const info = BODY_PARTS_INFO[pKey];
              const isSelected = selectedPart === pKey;
              return (
                <Pressable
                  key={pKey}
                  onPress={() => onSelectPart(pKey)}
                  style={({ pressed }) => [
                    measureStyles.musclePillBtn,
                    isSelected && {
                      shadowColor: palette.primary,
                      shadowOpacity: 0.28,
                      shadowRadius: 6,
                      elevation: 3,
                    },
                    pressed && s.btnPressed,
                  ]}
                >
                  {isSelected ? (
                    <LinearGradient
                      colors={[palette.primary, palette.secondary || palette.primary]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={measureStyles.musclePillGradient}
                    >
                      <Ionicons name={info.icon} size={13} color="#FFFFFF" />
                      <Text style={measureStyles.musclePillTextActive}>{info.shortLabel}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={measureStyles.musclePillInner}>
                      <Ionicons name={info.icon} size={13} color={C.sub} />
                      <Text style={measureStyles.musclePillTextInactive}>{info.shortLabel}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* BANNER DE RESUMEN: VALOR ACTUAL, DELTA Y RANGOS */}
        <View style={measureStyles.chartSummaryBanner}>
          <View>
            <Text style={measureStyles.bannerPartName}>{partInfo.label}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
              <Text style={measureStyles.bannerCurrentValue}>
                {hasData ? `${latestVal} cm` : '--'}
              </Text>
              {hasData && (
                <View
                  style={[
                    measureStyles.deltaBadge,
                    {
                      backgroundColor: isFavorable
                        ? 'rgba(16, 185, 129, 0.14)'
                        : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      delta === 0
                        ? 'remove-outline'
                        : isPositiveGrowth
                        ? 'arrow-up-outline'
                        : 'arrow-down-outline'
                    }
                    size={11}
                    color={isFavorable ? '#10B981' : '#EF4444'}
                  />
                  <Text
                    style={[
                      measureStyles.deltaBadgeText,
                      { color: isFavorable ? '#10B981' : '#EF4444' },
                    ]}
                  >
                    {delta > 0 ? `+${delta}` : `${delta}`} cm
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Mini métricas: Mínimo / Máximo en el período */}
          {hasData && (
            <View style={measureStyles.minMaxStatsRow}>
              <View style={measureStyles.miniStatBlock}>
                <Text style={measureStyles.miniStatLabel}>MÍN</Text>
                <Text style={measureStyles.miniStatValue}>{minVal} cm</Text>
              </View>
              <View style={measureStyles.miniStatDivider} />
              <View style={measureStyles.miniStatBlock}>
                <Text style={measureStyles.miniStatLabel}>MÁX</Text>
                <Text style={measureStyles.miniStatValue}>{maxVal} cm</Text>
              </View>
            </View>
          )}
        </View>

        {/* ÁREA DE GRÁFICA SVG */}
        <View style={measureStyles.svgChartWrapper}>
          {points.length === 0 ? (
            /* Estado sin datos en este período */
            <View style={measureStyles.chartEmptyState}>
              <View
                style={[
                  measureStyles.emptyStateIconCircle,
                  { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) },
                ]}
              >
                <Ionicons name="analytics-outline" size={26} color={palette.primary} />
              </View>
              <Text style={measureStyles.emptyStateTitle}>Sin registros en este período</Text>
              <Text style={measureStyles.emptyStateSubtitle}>
                Toca el croquis arriba para registrar tu primera medida de {partInfo.label.toLowerCase()}.
              </Text>
              <Pressable
                onPress={() => onOpenEditModal(selectedPart)}
                style={({ pressed }) => [
                  measureStyles.emptyAddBtn,
                  { borderColor: getPaletteColorWithAlpha(palette.primary, 0.4) },
                  pressed && s.btnPressed,
                ]}
              >
                <Ionicons name="add-circle-outline" size={14} color={palette.primary} />
                <Text style={[measureStyles.emptyAddBtnText, { color: palette.primary }]}>Registrar medida hoy</Text>
              </Pressable>
            </View>
          ) : points.length === 1 ? (
            /* Estado con un solo dato registrado */
            <View style={measureStyles.chartSinglePointState}>
              <View style={measureStyles.singlePointHero}>
                <LinearGradient
                  colors={[palette.primary, palette.secondary || palette.primary]}
                  style={measureStyles.singlePointCircle}
                >
                  <Text style={measureStyles.singlePointHeroVal}>{points[0].val}</Text>
                  <Text style={measureStyles.singlePointHeroUnit}>cm</Text>
                </LinearGradient>
              </View>
              <Text style={measureStyles.singlePointDate}>
                Registrado el {coords[0].dateLabel}
              </Text>
              <Text style={measureStyles.singlePointHint}>
                Registra mediciones en diferentes fechas para visualizar la curva de crecimiento muscular.
              </Text>
            </View>
          ) : (
            /* Curva SVG Dinámica con Puntos y Etiquetas */
            <View style={{ width: chartWidth, height: chartHeight, alignSelf: 'center' }}>
              <Svg width={chartWidth} height={chartHeight}>
                <Defs>
                  <SvgGradient id="growthCurveGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={palette.primary} stopOpacity="0.32" />
                    <Stop offset="100%" stopColor={palette.secondary || palette.primary} stopOpacity="0.02" />
                  </SvgGradient>
                </Defs>

                {/* Líneas guía horizontales sutiles */}
                <Line
                  x1={paddingX}
                  y1={paddingY}
                  x2={chartWidth - paddingX}
                  y2={paddingY}
                  stroke="rgba(203, 213, 225, 0.35)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />
                <Line
                  x1={paddingX}
                  y1={chartHeight / 2}
                  x2={chartWidth - paddingX}
                  y2={chartHeight / 2}
                  stroke="rgba(203, 213, 225, 0.25)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />
                <Line
                  x1={paddingX}
                  y1={chartHeight - paddingY}
                  x2={chartWidth - paddingX}
                  y2={chartHeight - paddingY}
                  stroke="rgba(203, 213, 225, 0.45)"
                  strokeWidth={1}
                />

                {/* Sombreado translúcido bajo la curva */}
                <Path d={fillPathD} fill="url(#growthCurveGrad)" />

                {/* Curva de crecimiento suave */}
                <Path
                  d={curvePathD}
                  fill="none"
                  stroke={palette.primary}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Puntos y halos de datos */}
                {coords.map((c, i) => {
                  const isActive = i === safeActiveIdx;
                  const isCrowded = coords.length > 14;
                  return (
                    <G key={i} onPress={() => setActivePointIndex(i)}>
                      {/* Zona táctil invisible amplia */}
                      <Circle cx={c.x} cy={c.y} r={16} fill="transparent" />

                      {isActive && (
                        <Circle
                          cx={c.x}
                          cy={c.y}
                          r={10}
                          fill={getPaletteColorWithAlpha(palette.primary, 0.25)}
                        />
                      )}

                      <Circle
                        cx={c.x}
                        cy={c.y}
                        r={isActive ? 5.5 : isCrowded ? 2.5 : 4}
                        fill={isActive ? '#FFFFFF' : palette.primary}
                        stroke={palette.primary}
                        strokeWidth={isActive ? 2.5 : 1}
                      />
                      {isActive && (
                        <Circle cx={c.x} cy={c.y} r={2.5} fill={palette.primary} />
                      )}
                    </G>
                  );
                })}
              </Svg>

              {/* Etiquetas flotantes sobre los puntos (Valores numéricos sin solapamiento) */}
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {coords.map((c, i) => {
                  const isActive = i === safeActiveIdx;
                  // Si hay muchos puntos, solo se dibuja la burbuja del punto activo seleccionado
                  const showBubble = coords.length <= 6 || isActive;
                  if (!showBubble) return null;

                  return (
                    <View
                      key={i}
                      style={[
                        measureStyles.chartPointValueBubble,
                        {
                          left: Math.max(4, Math.min(chartWidth - 54, c.x - 27)),
                          top: Math.max(2, c.y - 28),
                          borderColor: isActive
                            ? palette.primary
                            : getPaletteColorWithAlpha(palette.primary, 0.45),
                          backgroundColor: isActive
                            ? (palette.isDark ? '#0F172A' : '#FFFFFF')
                            : undefined,
                          paddingHorizontal: 6,
                          minWidth: 48,
                          zIndex: isActive ? 10 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          measureStyles.chartPointValueText,
                          { color: palette.primary, fontWeight: isActive ? '900' : '700' },
                        ]}
                      >
                        {c.val}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Fechas debajo de la gráfica (muestreadas limpiamente sin solapamiento) */}
              <View style={measureStyles.chartDatesRow}>
                {sampledDateIndices.map((idx) => {
                  const c = coords[idx];
                  if (!c) return null;
                  const isActive = idx === safeActiveIdx;
                  return (
                    <View
                      key={idx}
                      style={{
                        position: 'absolute',
                        left: Math.max(0, Math.min(chartWidth - 50, c.x - 25)),
                        width: 50,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={[
                          measureStyles.chartDateText,
                          isActive && {
                            color: palette.primary,
                            fontWeight: '800',
                          },
                        ]}
                      >
                        {c.dateLabel}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </LinearGradient>
    </View>
  );
}

/* ==========================================================
   RESUMEN EN GRID DE TODAS LAS MEDIDAS CORPORALES
========================================================== */
function MeasurementsSummaryGrid({
  measurements,
  onSelectPart,
}: {
  measurements: DayMeasurements;
  onSelectPart: (p: BodyPartKey) => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  const sections: {
    title: string;
    icon: any;
    color: string;
    keys: BodyPartKey[];
  }[] = [
    {
      title: 'Torso & Espalda',
      icon: 'shield-outline',
      color: palette.primary,
      keys: ['chest', 'back', 'waist', 'glutes'],
    },
    {
      title: 'Brazos & Antebrazos',
      icon: 'barbell-outline',
      color: palette.secondary || palette.primary,
      keys: ['right_arm', 'left_arm', 'right_forearm', 'left_forearm'],
    },
    {
      title: 'Piernas & Pantorrillas',
      icon: 'walk-outline',
      color: palette.accent || palette.primary,
      keys: ['right_thigh', 'left_thigh', 'right_calf', 'left_calf'],
    },
  ];

  return (
    <View style={measureStyles.gridContainer}>
      <View style={measureStyles.gridHeaderRow}>
        <View style={measureStyles.gridHeaderTag}>
          <Ionicons name="list-outline" size={13} color={palette.primary} />
          <Text style={[measureStyles.gridHeaderTagText, { color: palette.primary }]}>REGISTRO RÁPIDO</Text>
        </View>
        <Text style={[measureStyles.gridHeaderTitle, palette.isDark && { color: '#FFFFFF' }]}>Todas las medidas</Text>
      </View>

      {sections.map((sec) => (
        <View key={sec.title} style={measureStyles.sectionBlock}>
          <View style={measureStyles.sectionHeaderRow}>
            <Ionicons name={sec.icon} size={15} color={sec.color} />
            <Text style={[measureStyles.sectionTitle, palette.isDark && { color: '#FFFFFF' }]}>{sec.title}</Text>
          </View>

          <View style={measureStyles.cardsGrid}>
            {sec.keys.map((k) => {
              const info = BODY_PARTS_INFO[k];
              const val = measurements[k];
              const hasVal = val !== undefined && val > 0;

              return (
                <Pressable
                  key={k}
                  onPress={() => onSelectPart(k)}
                  style={({ pressed }) => [
                    measureStyles.itemCard,
                    {
                      backgroundColor: palette.isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: palette.isDark ? '#334155' : C.borderLight,
                    },
                    !hasVal
                      ? {
                          borderColor: getPaletteColorWithAlpha(palette.primary, 0.45),
                          backgroundColor: palette.isDark
                            ? getPaletteColorWithAlpha(palette.primary, 0.08)
                            : getPaletteColorWithAlpha(palette.primary, 0.04),
                        }
                      : {
                          borderColor: palette.primary,
                          backgroundColor: palette.isDark
                            ? palette.primary
                            : getPaletteColorWithAlpha(palette.primary, 0.16),
                        },
                    pressed && s.btnPressed,
                  ]}
                >
                  <View style={measureStyles.itemCardTop}>
                    <Text
                      style={[
                        measureStyles.itemCardLabel,
                        palette.isDark && (hasVal ? { color: '#FFFFFF' } : { color: '#CBD5E1' }),
                      ]}
                      numberOfLines={1}
                    >
                      {info.label}
                    </Text>
                    {hasVal ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={palette.isDark ? '#FFFFFF' : palette.primary}
                      />
                    ) : (
                      <Ionicons name="add-circle-outline" size={14} color={palette.primary} />
                    )}
                  </View>

                  <View style={measureStyles.itemCardBottom}>
                    {hasVal ? (
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2 }}>
                        <Text style={[measureStyles.itemCardValNum, palette.isDark && { color: '#FFFFFF' }]}>{val}</Text>
                        <Text style={[measureStyles.itemCardValUnit, { color: palette.isDark ? '#FFFFFF' : palette.primary }]}>cm</Text>
                      </View>
                    ) : (
                      <Text style={[measureStyles.itemCardEmpty, { color: palette.primary }]}>+ Medir</Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

/* ==========================================================
   MODAL PARA AGREGAR O EDITAR LA MEDIDA (PERFECTO Y CENTRADO)
========================================================== */
function MeasurementEditModal({
  visible,
  partKey,
  currentValue,
  dateKeyStr,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  partKey: BodyPartKey;
  currentValue?: number;
  dateKeyStr: string;
  onClose: () => void;
  onSave: (val: number) => void;
  onDelete: () => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  const info = BODY_PARTS_INFO[partKey];
  const [valStr, setValStr] = useState<string>(
    currentValue !== undefined ? String(currentValue) : ''
  );

  const numVal = parseFloat(valStr) || (info.defaultAvg || 30);

  const adjustVal = (delta: number) => {
    const base = parseFloat(valStr) || (info.defaultAvg || 30);
    const updated = Math.max(0, Math.round((base + delta) * 10) / 10);
    setValStr(String(updated));
  };

  const handleSave = () => {
    Keyboard.dismiss();
    const parsed = parseFloat(valStr.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      Alert.alert('Valor inválido', 'Por favor ingresa un número de medida válido mayor a 0 cm.');
      return;
    }
    onSave(parsed);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={measureStyles.modalBackdropOverlay} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 30 : 0}
          style={measureStyles.modalKeyboardContainer}
        >
          <ScrollView
            contentContainerStyle={measureStyles.modalScrollWrapper}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <Pressable style={measureStyles.modalDialogCard} onPress={(e) => e.stopPropagation()}>
              {/* Cabecera del Modal */}
              <View style={measureStyles.modalHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View style={[measureStyles.modalIconCircle, { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) }]}>
                    <Ionicons name={info.icon} size={20} color={palette.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={measureStyles.modalTitle} numberOfLines={1}>{info.label}</Text>
                    <Text style={measureStyles.modalSubtitle}>Fecha: {dateKeyStr}</Text>
                  </View>
                </View>

                <Pressable onPress={onClose} style={measureStyles.modalCloseBtn} hitSlop={10}>
                  <Ionicons name="close" size={22} color={C.sub} />
                </Pressable>
              </View>

              {/* Campo Central Grande con Teclado Numérico y Ajustes */}
              <View style={measureStyles.numberInputBigContainer}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <Text style={measureStyles.numberInputHint}>Perímetro corporal</Text>
                  <Pressable onPress={() => Keyboard.dismiss()} hitSlop={8}>
                    <Text style={[measureStyles.hideKeyboardHint, { color: palette.primary }]}>Ocultar teclado ▾</Text>
                  </Pressable>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
                  <TextInput
                    value={valStr}
                    onChangeText={setValStr}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    placeholder={String(info.defaultAvg || 30)}
                    placeholderTextColor={C.subMuted}
                    style={measureStyles.numberInputBig}
                  />
                  <Text style={[measureStyles.numberUnitBig, { color: palette.primary }]}>cm</Text>
                </View>

                {/* Steppers rápidos de ajuste (+/- 0.1, +/- 0.5, +/- 1.0) */}
                <View style={measureStyles.stepperRow}>
                  {[-1.0, -0.5, -0.1, +0.1, +0.5, +1.0].map((step) => (
                    <Pressable
                      key={step}
                      onPress={() => adjustVal(step)}
                      style={({ pressed }) => [
                        measureStyles.stepperBtn,
                        pressed && s.btnPressed,
                      ]}
                    >
                      <Text style={[measureStyles.stepperBtnText, { color: palette.primary }]}>
                        {step > 0 ? `+${step}` : `${step}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Botones de Acción (Siempre Visibles y centrados) */}
              <View style={measureStyles.modalActionsRow}>
                {currentValue !== undefined && (
                  <Pressable
                    onPress={() => {
                      Alert.alert(
                        'Eliminar medida',
                        `¿Deseas eliminar la medida de ${info.label}?`,
                        [
                          { text: 'Cancelar', style: 'cancel' },
                          { text: 'Eliminar', style: 'destructive', onPress: onDelete },
                        ]
                      );
                    }}
                    style={measureStyles.deleteActionBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color={C.danger} />
                  </Pressable>
                )}

                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    icon="checkmark-circle"
                    label="Guardar medida"
                    onPress={handleSave}
                  />
                </View>
              </View>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

/* ==========================================================
   MODAL PARA AGREGAR / EDITAR PESO CORPORAL (CENTRADO)
========================================================== */
function WeightEditModal({
  visible,
  currentWeight,
  currentBodyFat,
  dateKeyStr,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  currentWeight?: number;
  currentBodyFat?: number;
  dateKeyStr: string;
  onClose: () => void;
  onSave: (w: number, bodyFat?: number) => void;
  onDelete: () => void;
}) {
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);

  const [valStr, setValStr] = useState<string>(
    currentWeight !== undefined ? String(currentWeight) : ''
  );
  const [fatStr, setFatStr] = useState<string>(
    currentBodyFat !== undefined ? String(currentBodyFat) : ''
  );

  useEffect(() => {
    if (visible) {
      setValStr(currentWeight !== undefined ? String(currentWeight) : '');
      setFatStr(currentBodyFat !== undefined ? String(currentBodyFat) : '');
    }
  }, [visible, currentWeight, currentBodyFat]);

  const adjustWeight = (delta: number) => {
    const base = parseFloat(valStr.replace(',', '.')) || 75.0;
    const updated = Math.max(20, Math.round((base + delta) * 10) / 10);
    setValStr(String(updated));
  };

  const adjustFat = (delta: number) => {
    const base = parseFloat(fatStr.replace(',', '.')) || 15.0;
    const updated = Math.max(3, Math.min(65, Math.round((base + delta) * 10) / 10));
    setFatStr(String(updated));
  };

  const handleSave = () => {
    Keyboard.dismiss();
    const parsed = parseFloat(valStr.trim().replace(',', '.'));
    if (isNaN(parsed) || parsed < 20 || parsed > 350) {
      Alert.alert('Peso inválido', 'Por favor ingresa un peso corporal válido en kg (ej: 75.5).');
      return;
    }
    let parsedFat: number | undefined = undefined;
    if (fatStr.trim().length > 0) {
      const f = parseFloat(fatStr.trim().replace(',', '.'));
      if (isNaN(f) || f < 3 || f > 70) {
        Alert.alert('% Grasa inválido', 'Por favor ingresa un porcentaje de grasa válido entre 3% y 70% (ej: 14.8).');
        return;
      }
      parsedFat = f;
    }
    onSave(parsed, parsedFat);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={measureStyles.modalBackdropOverlay} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 30 : 0}
          style={measureStyles.modalKeyboardContainer}
        >
          <ScrollView
            contentContainerStyle={measureStyles.modalScrollWrapper}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <Pressable
              style={[
                measureStyles.modalDialogCard,
                {
                  backgroundColor: palette.isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: palette.isDark ? '#334155' : C.borderLight,
                  borderWidth: palette.isDark ? 1 : 0,
                },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <View style={measureStyles.modalHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View style={[measureStyles.modalIconCircle, { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.14) }]}>
                    <Ionicons name="scale-outline" size={20} color={palette.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[measureStyles.modalTitle, { color: palette.isDark ? '#FFFFFF' : C.text }]}>
                      Composición Corporal
                    </Text>
                    <Text style={measureStyles.modalSubtitle}>Fecha: {dateKeyStr}</Text>
                  </View>
                </View>

                <Pressable onPress={onClose} style={measureStyles.modalCloseBtn} hitSlop={10}>
                  <Ionicons name="close" size={22} color={palette.isDark ? '#94A3B8' : C.sub} />
                </Pressable>
              </View>

              {/* Indicador de Registro Manual */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                  borderRadius: 12,
                  paddingVertical: 9,
                  paddingHorizontal: 12,
                  marginBottom: 14,
                  borderWidth: 1,
                  borderColor: getPaletteColorWithAlpha(palette.primary, 0.2),
                }}
              >
                <Ionicons name="create-outline" size={17} color={palette.primary} />
                <Text
                  style={{
                    fontSize: 11.5,
                    color: palette.isDark ? '#E2E8F0' : C.text,
                    fontWeight: '600',
                    flex: 1,
                    lineHeight: 16,
                  }}
                >
                  Ingresa tu peso corporal y porcentaje de grasa manualmente para esta fecha:
                </Text>
              </View>

              {/* 1. Input Peso Corporal */}
              <View
                style={[
                  measureStyles.numberInputBigContainer,
                  {
                    backgroundColor: palette.isDark ? 'rgba(15, 23, 42, 0.65)' : '#F8FAFF',
                    borderColor: palette.isDark ? '#334155' : C.borderLight,
                    marginBottom: 12,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="scale-outline" size={13} color={palette.primary} />
                    <Text style={[measureStyles.numberInputHint, { color: palette.isDark ? '#CBD5E1' : C.sub }]}>
                      Peso Corporal
                    </Text>
                  </View>
                  <Pressable onPress={() => Keyboard.dismiss()} hitSlop={8}>
                    <Text style={[measureStyles.hideKeyboardHint, { color: palette.primary }]}>Ocultar ▾</Text>
                  </Pressable>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
                  <TextInput
                    value={valStr}
                    onChangeText={setValStr}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    placeholder="75.0"
                    placeholderTextColor={palette.isDark ? '#64748B' : C.subMuted}
                    style={[measureStyles.numberInputBig, { color: palette.isDark ? '#FFFFFF' : C.text, fontSize: 32 }]}
                  />
                  <Text style={[measureStyles.numberUnitBig, { color: palette.primary, fontSize: 20 }]}>kg</Text>
                </View>

                {/* Steppers Peso */}
                <View style={measureStyles.stepperRow}>
                  {[-1.0, -0.5, -0.1, +0.1, +0.5, +1.0].map((step) => (
                    <Pressable
                      key={step}
                      onPress={() => adjustWeight(step)}
                      style={({ pressed }) => [
                        measureStyles.stepperBtn,
                        {
                          backgroundColor: palette.isDark ? 'rgba(51, 65, 85, 0.6)' : '#FFFFFF',
                          borderColor: palette.isDark ? '#475569' : C.borderLight,
                        },
                        pressed && s.btnPressed,
                      ]}
                    >
                      <Text style={[measureStyles.stepperBtnText, { color: palette.primary }]}>
                        {step > 0 ? `+${step}` : `${step}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* 2. Input % Grasa Corporal */}
              <View
                style={[
                  measureStyles.numberInputBigContainer,
                  {
                    backgroundColor: palette.isDark ? 'rgba(15, 23, 42, 0.65)' : '#F8FAFF',
                    borderColor: palette.isDark ? '#334155' : C.borderLight,
                    marginBottom: 16,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="water-outline" size={13} color={palette.primary} />
                    <Text style={[measureStyles.numberInputHint, { color: palette.isDark ? '#CBD5E1' : C.sub }]}>
                      % Grasa Corporal (opcional)
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
                  <TextInput
                    value={fatStr}
                    onChangeText={setFatStr}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    placeholder="14.8"
                    placeholderTextColor={palette.isDark ? '#64748B' : C.subMuted}
                    style={[measureStyles.numberInputBig, { color: palette.isDark ? '#FFFFFF' : C.text, fontSize: 32 }]}
                  />
                  <Text style={[measureStyles.numberUnitBig, { color: palette.primary, fontSize: 20 }]}>%</Text>
                </View>

                {/* Steppers Grasa */}
                <View style={measureStyles.stepperRow}>
                  {[-1.0, -0.5, -0.1, +0.1, +0.5, +1.0].map((step) => (
                    <Pressable
                      key={`fat-${step}`}
                      onPress={() => adjustFat(step)}
                      style={({ pressed }) => [
                        measureStyles.stepperBtn,
                        {
                          backgroundColor: palette.isDark ? 'rgba(51, 65, 85, 0.6)' : '#FFFFFF',
                          borderColor: palette.isDark ? '#475569' : C.borderLight,
                        },
                        pressed && s.btnPressed,
                      ]}
                    >
                      <Text style={[measureStyles.stepperBtnText, { color: palette.primary }]}>
                        {step > 0 ? `+${step}` : `${step}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Actions */}
              <View style={measureStyles.modalActionsRow}>
                {currentWeight !== undefined && (
                  <Pressable
                    onPress={() => {
                      Alert.alert(
                        'Eliminar registro',
                        `¿Deseas eliminar el registro de peso y composición de este día?`,
                        [
                          { text: 'Cancelar', style: 'cancel' },
                          { text: 'Eliminar', style: 'destructive', onPress: onDelete },
                        ]
                      );
                    }}
                    style={measureStyles.deleteActionBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color={C.danger} />
                  </Pressable>
                )}

                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    icon="checkmark-circle"
                    label="Guardar métricas"
                    onPress={handleSave}
                  />
                </View>
              </View>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

/* ==========================================================
   PESTAÑA 2: SECCIÓN FOTOS DE PROGRESO Y PROYECTOR TIPO GIF
========================================================== */
type PhotoAngleFilter = 'front' | 'side' | 'back' | 'all';

const PHOTO_ANGLES: {
  key: 'front' | 'side' | 'back';
  label: string;
  shortDesc: string;
  icon: any;
  accent: string;
}[] = [
  {
    key: 'front',
    label: 'Frente',
    shortDesc: 'Vista frontal',
    icon: 'person-outline',
    accent: '#8B5CF6',
  },
  {
    key: 'side',
    label: 'Perfil',
    shortDesc: 'Vista lateral',
    icon: 'body-outline',
    accent: '#EC4899',
  },
  {
    key: 'back',
    label: 'Espalda',
    shortDesc: 'Vista posterior',
    icon: 'refresh-outline',
    accent: '#10B981',
  },
];

const PROJECTOR_FILTER_OPTIONS: {
  key: PhotoAngleFilter;
  label: string;
  icon: any;
}[] = [
  { key: 'front', label: 'Frente', icon: 'person-outline' },
  { key: 'side', label: 'Perfil', icon: 'body-outline' },
  { key: 'back', label: 'Espalda', icon: 'refresh-outline' },
  { key: 'all', label: 'Todas', icon: 'albums-outline' },
];

const GIF_SPEEDS: { label: string; desc: string; ms: number }[] = [
  { label: '0.5x', desc: '0.5x (Lento)', ms: 950 },
  { label: '1x', desc: '1x (Normal)', ms: 550 },
  { label: '2x', desc: '2x (Rápido)', ms: 280 },
  { label: '3x', desc: '3x (Turbo)', ms: 185 },
  { label: '4x', desc: '4x (Ultra)', ms: 140 },
  { label: '5x', desc: '5x (Máximo)', ms: 110 },
];

const EDGE_DELAY_OPTIONS: { val: number; label: string }[] = [
  { val: 0, label: '0s (Sin pausa)' },
  { val: 1, label: '1s' },
  { val: 2, label: '2s' },
  { val: 3, label: '3s' },
  { val: 4, label: '4s' },
  { val: 5, label: '5s' },
];

// Decodifica Base64 a Uint8Array en JS puro sin depender de Buffer
function base64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let pad = 0;
  if (clean.endsWith('==')) pad = 2;
  else if (clean.endsWith('=')) pad = 1;
  const byteLength = Math.floor((len * 3) / 4) - pad;
  const bytes = new Uint8Array(byteLength);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const enc1 = chars.indexOf(clean.charAt(i));
    const enc2 = chars.indexOf(clean.charAt(i + 1));
    const enc3 = chars.indexOf(clean.charAt(i + 2));
    const enc4 = chars.indexOf(clean.charAt(i + 3));

    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;

    if (p < byteLength) bytes[p++] = chr1;
    if (p < byteLength && enc3 !== 64 && clean.charAt(i + 2) !== '=') bytes[p++] = chr2;
    if (p < byteLength && enc4 !== 64 && clean.charAt(i + 3) !== '=') bytes[p++] = chr3;
  }
  return bytes;
}

/* ==========================================================
   RENDERIZADOR CINEMATOGRÁFICO DE MÉTRICAS Y CODIFICADOR .MP4 (H.264)
========================================================== */
export interface GifResolvedMetric {
  key: string;
  label: string;
  valueText: string;
  colorHex: string;
  rgb: [number, number, number];
}

// Fuente bitmap 5x7 compacta para estampar texto nítido dentro de cada fotograma RGBA del video .mp4
const BITMAP_FONT_5X7: Record<string, number[]> = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x06, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  ':': [0x00, 0x04, 0x04, 0x00, 0x04, 0x04, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x06],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '%': [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  '#': [0x0a, 0x1f, 0x0a, 0x0a, 0x1f, 0x0a, 0x0a],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
};

function normalizeBitmapText(input: string): string {
  return input
    .toUpperCase()
    .replace(/Á/g, 'A')
    .replace(/É/g, 'E')
    .replace(/Í/g, 'I')
    .replace(/Ó/g, 'O')
    .replace(/Ú/g, 'U')
    .replace(/Ü/g, 'U')
    .replace(/Ñ/g, 'N');
}

// Degradado vertical suave para integrar las métricas orgánicamente dentro del video
function drawVerticalGradientScrim(
  data: Uint8Array,
  width: number,
  height: number,
  yStart: number,
  yEnd: number,
  r: number,
  g: number,
  b: number,
  alphaStart: number,
  alphaEnd: number
) {
  const sY = Math.max(0, Math.floor(yStart));
  const eY = Math.min(height, Math.floor(yEnd));
  const span = Math.max(1, eY - sY);

  for (let y = sY; y < eY; y++) {
    const t = (y - sY) / span;
    // Curva suave (smoothstep) para que no se note ningún corte brusco sobre la foto
    const smoothT = t * t * (3 - 2 * t);
    const alpha = alphaStart + (alphaEnd - alphaStart) * smoothT;
    if (alpha <= 0.005) continue;
    const invA = 1 - alpha;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      data[idx] = Math.round(data[idx] * invA + r * alpha);
      data[idx + 1] = Math.round(data[idx + 1] * invA + g * alpha);
      data[idx + 2] = Math.round(data[idx + 2] * invA + b * alpha);
      data[idx + 3] = 255;
    }
  }
}

// Tarjeta redondeada estilo cristal (frosted glass) integrada en el video
function drawRoundedRectRgba(
  data: Uint8Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  radius: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
  borderRgb?: [number, number, number],
  borderAlpha = 0.22
) {
  const startX = Math.max(0, Math.floor(x0));
  const startY = Math.max(0, Math.floor(y0));
  const endX = Math.min(width, Math.floor(x0 + w));
  const endY = Math.min(height, Math.floor(y0 + h));
  const rad = Math.max(1, Math.min(radius, Math.floor(w / 2), Math.floor(h / 2)));

  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      let dx = 0;
      let dy = 0;
      if (x < x0 + rad) dx = x0 + rad - x - 0.5;
      else if (x >= x0 + w - rad) dx = x - (x0 + w - rad - 0.5);
      if (y < y0 + rad) dy = y0 + rad - y - 0.5;
      else if (y >= y0 + h - rad) dy = y - (y0 + h - rad - 0.5);

      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > rad + 0.5) continue;

      const isBorder =
        borderRgb &&
        ((dist >= rad - 1.1 && dist <= rad + 0.5) ||
          (dx === 0 && (y === startY || y === endY - 1)) ||
          (dy === 0 && (x === startX || x === endX - 1)));

      const idx = (y * width + x) * 4;
      if (isBorder && borderRgb) {
        const invB = 1 - borderAlpha;
        data[idx] = Math.round(data[idx] * invB + borderRgb[0] * borderAlpha);
        data[idx + 1] = Math.round(data[idx + 1] * invB + borderRgb[1] * borderAlpha);
        data[idx + 2] = Math.round(data[idx + 2] * invB + borderRgb[2] * borderAlpha);
      } else {
        const invA = 1 - alpha;
        data[idx] = Math.round(data[idx] * invA + r * alpha);
        data[idx + 1] = Math.round(data[idx + 1] * invA + g * alpha);
        data[idx + 2] = Math.round(data[idx + 2] * invA + b * alpha);
      }
      data[idx + 3] = 255;
    }
  }
}

function drawBitmapString(
  data: Uint8Array,
  width: number,
  height: number,
  rawText: string,
  x0: number,
  y0: number,
  scale: number,
  r: number,
  g: number,
  b: number,
  withShadow = true
) {
  const text = normalizeBitmapText(rawText);

  const renderPass = (offsetX: number, offsetY: number, cr: number, cg: number, cb: number, alpha: number) => {
    let cursorX = Math.floor(x0 + offsetX);
    const startY = Math.floor(y0 + offsetY);
    const invA = 1 - alpha;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const glyph = BITMAP_FONT_5X7[ch] || BITMAP_FONT_5X7[' '];
      for (let row = 0; row < 7; row++) {
        const rowBits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if ((rowBits >> (4 - col)) & 1) {
            for (let sy = 0; sy < scale; sy++) {
              const py = startY + row * scale + sy;
              if (py < 0 || py >= height) continue;
              for (let sx = 0; sx < scale; sx++) {
                const px = cursorX + col * scale + sx;
                if (px < 0 || px >= width) continue;
                const idx = (py * width + px) * 4;
                if (alpha >= 0.99) {
                  data[idx] = cr;
                  data[idx + 1] = cg;
                  data[idx + 2] = cb;
                } else {
                  data[idx] = Math.round(data[idx] * invA + cr * alpha);
                  data[idx + 1] = Math.round(data[idx + 1] * invA + cg * alpha);
                  data[idx + 2] = Math.round(data[idx + 2] * invA + cb * alpha);
                }
                data[idx + 3] = 255;
              }
            }
          }
        }
      }
      cursorX += 6 * scale;
    }
  };

  if (withShadow) {
    renderPass(1, 1, 5, 8, 18, 0.72);
  }
  renderPass(0, 0, r, g, b, 1);
}

// Convierte color hexadecimal (#RRGGBB o #RGB) a tupla RGB
export function hexToRgbTuple(hex: string): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [139, 92, 246];
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return [139, 92, 246];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Estampa la fecha y las métricas con acabado cinematográfico integrado en el video (sin ángulo ni texto inicio/final)
function burnVideoMetricsOntoRgbaFrame(
  data: Uint8Array,
  width: number,
  height: number,
  frameInfo: {
    formattedDate: string;
    metrics: GifResolvedMetric[];
  }
) {
  const k = Math.max(1, Math.round(width / 352));

  // 1. Degradado superior sutil + cápsula traslúcida únicamente con la fecha
  drawVerticalGradientScrim(data, width, height, 0, 56 * k, 7, 11, 20, 0.58, 0.0);

  const dateText = frameInfo.formattedDate;
  const datePillW = (dateText.length * 12 + 28) * k;
  const datePillH = 26 * k;
  drawRoundedRectRgba(
    data,
    width,
    height,
    12 * k,
    12 * k,
    datePillW,
    datePillH,
    8 * k,
    15,
    23,
    42,
    0.55,
    [255, 255, 255],
    0.14
  );
  // Punto luminoso junto a la fecha
  drawRoundedRectRgba(data, width, height, 20 * k, 21 * k, 6 * k, 8 * k, 3 * k, 255, 255, 255, 0.95);
  drawBitmapString(data, width, height, dateText, 31 * k, 18 * k, 2 * k, 255, 255, 255, true);

  // 2. Degradado inferior cinematográfico + tarjetas de métricas en grid 2 columnas integradas al video
  const metrics = frameInfo.metrics;
  if (metrics.length > 0) {
    const cols = metrics.length === 1 ? 1 : 2;
    const rows = Math.ceil(metrics.length / cols);
    const cardH = 34 * k;
    const gapX = 8 * k;
    const gapY = 7 * k;
    const padX = 12 * k;
    const bottomPad = 14 * k;
    const totalGridH = rows * cardH + (rows - 1) * gapY;
    const scrimTop = Math.max(60 * k, height - totalGridH - bottomPad - 46 * k);

    // Sombreado degradado suave desde transparente hasta oscuro en la base del video
    drawVerticalGradientScrim(data, width, height, scrimTop, height, 8, 12, 24, 0.0, 0.92);

    const availW = width - padX * 2;
    const cardW = cols === 1 ? availW : Math.floor((availW - gapX) / 2);
    const startGridY = height - totalGridH - bottomPad;

    for (let i = 0; i < metrics.length; i++) {
      const m = metrics[i];
      const rIdx = Math.floor(i / cols);
      const cIdx = i % cols;
      const isLastOdd = cols === 2 && i === metrics.length - 1 && metrics.length % 2 === 1;
      const thisCardW = isLastOdd ? availW : cardW;
      const cx = padX + cIdx * (cardW + gapX);
      const cy = startGridY + rIdx * (cardH + gapY);

      if (cy < 45 * k || cy + cardH > height) continue;

      // Tarjeta glassmorphic traslúcida delicada y profesional
      drawRoundedRectRgba(
        data,
        width,
        height,
        cx,
        cy,
        thisCardW,
        cardH,
        7 * k,
        15,
        23,
        42,
        0.52,
        [255, 255, 255],
        0.12
      );

      // Barra vertical neón fina de acento a la izquierda de cada métrica
      drawRoundedRectRgba(
        data,
        width,
        height,
        cx + 5 * k,
        cy + 7 * k,
        2 * k,
        cardH - 14 * k,
        k,
        m.rgb[0],
        m.rgb[1],
        m.rgb[2],
        1
      );

      // Nombre de la métrica arriba en gris neutro slate
      drawBitmapString(
        data,
        width,
        height,
        m.label.slice(0, 18).toUpperCase(),
        cx + 11 * k,
        cy + 5 * k,
        1 * k,
        148,
        163,
        184,
        true
      );

      // Valor de la métrica abajo en blanco nítido profesional
      drawBitmapString(
        data,
        width,
        height,
        m.valueText.slice(0, 13),
        cx + 11 * k,
        cy + 15 * k,
        2 * k,
        255,
        255,
        255,
        true
      );
    }
  }
}

/* ==========================================================
   CODIFICADOR MP4 (H.264 / AVC1) EN JAVASCRIPT PURO
========================================================== */
class H264BitWriter {
  buf: Uint8Array;
  len = 0;
  currByte = 0;
  bitPos = 0;

  constructor(initialCapacity = 300 * 1024) {
    this.buf = new Uint8Array(initialCapacity);
  }

  ensureCapacity(extra: number) {
    if (this.len + extra > this.buf.length) {
      const next = new Uint8Array(Math.max(this.buf.length * 2, this.len + extra));
      next.set(this.buf);
      this.buf = next;
    }
  }

  writeBit(bit: number) {
    this.currByte = (this.currByte << 1) | (bit & 1);
    this.bitPos++;
    if (this.bitPos === 8) {
      this.ensureCapacity(1);
      this.buf[this.len++] = this.currByte;
      this.currByte = 0;
      this.bitPos = 0;
    }
  }

  writeBits(val: number, count: number) {
    for (let i = count - 1; i >= 0; i--) {
      this.writeBit((val >>> i) & 1);
    }
  }

  writeByteAligned(b: number) {
    this.ensureCapacity(1);
    this.buf[this.len++] = b & 0xff;
  }

  writeUE(val: number) {
    const codeNum = val + 1;
    let bits = 0;
    let tmp = codeNum;
    while (tmp > 0) {
      bits++;
      tmp >>>= 1;
    }
    for (let i = 0; i < bits - 1; i++) {
      this.writeBit(0);
    }
    this.writeBits(codeNum, bits);
  }

  writeSE(val: number) {
    const mapped = val <= 0 ? -2 * val : 2 * val - 1;
    this.writeUE(mapped);
  }

  alignZero() {
    while (this.bitPos !== 0) {
      this.writeBit(0);
    }
  }

  writeRbspTrailingBits() {
    this.writeBit(1);
    this.alignZero();
  }

  toUint8Array(): Uint8Array {
    return this.buf.subarray(0, this.len);
  }
}

function rbspToEbsp(rbsp: Uint8Array): Uint8Array {
  const out = new Uint8Array(rbsp.length + Math.floor(rbsp.length / 64) + 16);
  out[0] = rbsp[0];
  let outIdx = 1;
  let zeroCount = 0;
  for (let i = 1; i < rbsp.length; i++) {
    const b = rbsp[i];
    if (zeroCount === 2 && b <= 3) {
      out[outIdx++] = 0x03;
      zeroCount = 0;
    }
    out[outIdx++] = b;
    if (b === 0) zeroCount++;
    else zeroCount = 0;
  }
  return out.slice(0, outIdx);
}

function buildH264SpsNal(width: number, height: number): Uint8Array {
  const bw = new H264BitWriter(64);
  bw.writeBits(0x67, 8); // nal_ref_idc = 3, nal_unit_type = 7 (SPS)
  bw.writeBits(66, 8);   // profile_idc = 66 (Baseline Profile)
  bw.writeBits(0x80, 8); // constraint_set0_flag = 1
  bw.writeBits(41, 8);   // level_idc = 41 (Level 4.1)
  bw.writeUE(0);         // seq_parameter_set_id = 0
  bw.writeUE(4);         // log2_max_frame_num_minus4 = 4 (8-bit frame_num)
  bw.writeUE(0);         // pic_order_cnt_type = 0
  bw.writeUE(4);         // log2_max_pic_order_cnt_lsb_minus4 = 4 (8-bit poc_lsb)
  bw.writeUE(1);         // max_num_ref_frames = 1
  bw.writeBit(0);        // gaps_in_frame_num_value_allowed_flag = 0
  bw.writeUE(width / 16 - 1);
  bw.writeUE(height / 16 - 1);
  bw.writeBit(1);        // frame_mbs_only_flag = 1
  bw.writeBit(1);        // direct_8x8_inference_flag = 1
  bw.writeBit(0);        // frame_cropping_flag = 0
  bw.writeBit(0);        // vui_parameters_present_flag = 0
  bw.writeRbspTrailingBits();
  return rbspToEbsp(bw.toUint8Array());
}

function buildH264PpsNal(): Uint8Array {
  const bw = new H264BitWriter(64);
  bw.writeBits(0x68, 8); // nal_ref_idc = 3, nal_unit_type = 8 (PPS)
  bw.writeUE(0);         // pic_parameter_set_id = 0
  bw.writeUE(0);         // seq_parameter_set_id = 0
  bw.writeBit(0);        // entropy_coding_mode_flag = 0 (CAVLC)
  bw.writeBit(0);        // bottom_field_pic_order_in_frame_present_flag = 0
  bw.writeUE(0);         // num_slice_groups_minus1 = 0
  bw.writeUE(0);         // num_ref_idx_l0_default_active_minus1 = 0
  bw.writeUE(0);         // num_ref_idx_l1_default_active_minus1 = 0
  bw.writeBit(0);        // weighted_pred_flag = 0
  bw.writeBits(0, 2);    // weighted_bipred_idc = 0
  bw.writeSE(-14);       // pic_init_qp_minus26 = -14 (QP = 12 para alta fidelidad)
  bw.writeSE(0);         // pic_init_qs_minus26 = 0
  bw.writeSE(0);         // chroma_qp_index_offset = 0
  bw.writeBit(1);        // deblocking_filter_control_present_flag = 1
  bw.writeBit(0);        // constrained_intra_pred_flag = 0
  bw.writeBit(0);        // redundant_pic_cnt_present_flag = 0
  bw.writeRbspTrailingBits();
  return rbspToEbsp(bw.toUint8Array());
}

// Codificador CAVLC para coeficientes DC de bloque 4x4 Luma (0 <= nC < 2) y 2x2 Chroma DC (nC = -1)
function writeH264CavlcSingleCoeff(
  bw: H264BitWriter,
  coeff: number,
  isChromaDC: boolean
): number {
  if (coeff === 0) {
    if (isChromaDC) {
      bw.writeBits(1, 2); // 01: TotalCoeff = 0, TrailingOnes = 0 (Chroma DC Table 9-5)
    } else {
      bw.writeBit(1);     // 1: TotalCoeff = 0, TrailingOnes = 0 (0 <= nC < 2 Table 9-5)
    }
    return 0;
  }

  const absVal = Math.abs(coeff);
  if (absVal === 1) {
    // TotalCoeff = 1, TrailingOnes = 1
    if (isChromaDC) {
      bw.writeBit(1);     // 1
    } else {
      bw.writeBits(1, 2); // 01
    }
    bw.writeBit(coeff < 0 ? 1 : 0); // sign of TrailingOne
    bw.writeBit(1);                 // total_zeros = 0 (Table 9-7 / 9-9a para TotalCoeff = 1)
    return 1;
  }

  // TotalCoeff = 1, TrailingOnes = 0
  if (isChromaDC) {
    bw.writeBits(7, 6); // 000111
  } else {
    bw.writeBits(5, 6); // 000101
  }

  // Level coding (i = 0, TrailingOnes = 0 < 3 -> levelCode -= 2, suffixLength = 0)
  const levelCode = (coeff > 0 ? (coeff << 1) - 2 : -(coeff << 1) - 1) - 2;
  if (levelCode < 14) {
    for (let z = 0; z < levelCode; z++) bw.writeBit(0);
    bw.writeBit(1);
  } else if (levelCode < 30) {
    for (let z = 0; z < 14; z++) bw.writeBit(0);
    bw.writeBit(1);
    bw.writeBits(levelCode - 14, 4);
  } else {
    for (let z = 0; z < 15; z++) bw.writeBit(0);
    bw.writeBit(1);
    bw.writeBits(levelCode - 30, 12);
  }

  bw.writeBit(1); // total_zeros = 0 (Table 9-7 / 9-9a para TotalCoeff = 1)
  return 1;
}

// Codifica un fotograma clave IDR usando predicción estándar Intra_4x4 + CAVLC (100% compatible con decodificadores hardware de WhatsApp en Android y iOS)
function buildH264IdrSliceNal(
  rgba: Uint8Array,
  width: number,
  height: number,
  idrPicId: number
): Uint8Array {
  const bw = new H264BitWriter(width * height);
  bw.writeBits(0x65, 8); // nal_ref_idc = 3, nal_unit_type = 5 (IDR Picture)
  bw.writeUE(0);         // first_mb_in_slice = 0
  bw.writeUE(7);         // slice_type = 7 (I-slice)
  bw.writeUE(0);         // pic_parameter_set_id = 0
  bw.writeBits(0, 8);    // frame_num = 0 (8 bits)
  bw.writeUE(idrPicId);  // idr_pic_id
  bw.writeBits(0, 8);    // pic_order_cnt_lsb = 0 (8 bits)
  bw.writeBit(0);        // no_output_of_prior_pics_flag = 0
  bw.writeBit(0);        // long_term_reference_flag = 0
  bw.writeSE(0);         // slice_qp_delta = 0
  bw.writeUE(1);         // disable_deblocking_filter_idc = 1

  const mbW = width / 16;
  const mbH = height / 16;
  const cW = width / 2;
  const cH = height / 2;

  // Planos YUV420p originales (BT.601)
  const origY = new Uint8Array(width * height);
  const origU = new Uint8Array(cW * cH);
  const origV = new Uint8Array(cW * cH);

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOff + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      origY[rowOff + x] = Math.max(16, Math.min(235, ((66 * r + 129 * g + 25 * b + 128) >> 8) + 16));
      if ((y & 1) === 0 && (x & 1) === 0) {
        const cIdx = (y >> 1) * cW + (x >> 1);
        origU[cIdx] = Math.max(16, Math.min(240, ((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128));
        origV[cIdx] = Math.max(16, Math.min(240, ((112 * r - 94 * g - 18 * b + 128) >> 8) + 128));
      }
    }
  }

  // Planos reconstruidos exactamente como el decodificador H.264 para mantener predicción DC sin deriva
  const recY = new Uint8Array(width * height);
  const recU = new Uint8Array(cW * cH);
  const recV = new Uint8Array(cW * cH);

  for (let mbY = 0; mbY < mbH; mbY++) {
    for (let mbX = 0; mbX < mbW; mbX++) {
      // 1. mb_type = 0 (I_4x4)
      bw.writeUE(0);
      // 2. prev_intra4x4_pred_mode_flag = 1 para los 16 sub-bloques 4x4 (Intra_4x4_DC = 2)
      bw.writeBits(0xffff, 16);
      // 3. intra_chroma_pred_mode = 0 (Intra_Chroma_DC)
      bw.writeUE(0);
      // 4. coded_block_pattern = 31 (cbp_luma = 15, cbp_chroma = 1) -> codeNum = 1 en Tabla 9-4
      bw.writeUE(1);
      // 5. mb_qp_delta = 0
      bw.writeSE(0);

      // 6. 16 bloques Luma 4x4 en orden jerárquico H.264
      for (let blkIdx = 0; blkIdx < 16; blkIdx++) {
        const blkX = ((blkIdx & 4) >> 1) | (blkIdx & 1);
        const blkY = ((blkIdx & 8) >> 2) | ((blkIdx & 2) >> 1);
        const gx = mbX * 4 + blkX;
        const gy = mbY * 4 + blkY;
        const px = gx * 4;
        const py = gy * 4;

        const hasLeft = gx > 0;
        const hasTop = gy > 0;
        let predDC = 128;
        if (hasLeft && hasTop) {
          const sumL =
            recY[py * width + (px - 1)] +
            recY[(py + 1) * width + (px - 1)] +
            recY[(py + 2) * width + (px - 1)] +
            recY[(py + 3) * width + (px - 1)];
          const sumT =
            recY[(py - 1) * width + px] +
            recY[(py - 1) * width + px + 1] +
            recY[(py - 1) * width + px + 2] +
            recY[(py - 1) * width + px + 3];
          predDC = (sumL + sumT + 4) >> 3;
        } else if (hasLeft) {
          const sumL =
            recY[py * width + (px - 1)] +
            recY[(py + 1) * width + (px - 1)] +
            recY[(py + 2) * width + (px - 1)] +
            recY[(py + 3) * width + (px - 1)];
          predDC = (sumL + 2) >> 2;
        } else if (hasTop) {
          const sumT =
            recY[(py - 1) * width + px] +
            recY[(py - 1) * width + px + 1] +
            recY[(py - 1) * width + px + 2] +
            recY[(py - 1) * width + px + 3];
          predDC = (sumT + 2) >> 2;
        }

        let sumDiff = 0;
        for (let r = 0; r < 4; r++) {
          const rowBase = (py + r) * width + px;
          for (let c = 0; c < 4; c++) {
            sumDiff += origY[rowBase + c] - predDC;
          }
        }

        const z0 = Math.round(sumDiff / 10);
        writeH264CavlcSingleCoeff(bw, z0, false);

        const val = Math.max(0, Math.min(255, predDC + ((z0 * 40 + 32) >> 6)));
        for (let r = 0; r < 4; r++) {
          const rowBase = (py + r) * width + px;
          for (let c = 0; c < 4; c++) {
            recY[rowBase + c] = val;
          }
        }
      }

      // 7. Bloques Chroma DC (Cb y Cr, 8x8 cada uno)
      const cx = mbX * 8;
      const cy = mbY * 8;
      const hasChromaLeft = mbX > 0;
      const hasChromaTop = mbY > 0;

      const encodeChromaPlane = (origC: Uint8Array, recC: Uint8Array) => {
        const preds = [128, 128, 128, 128];
        let top0 = 0;
        let top1 = 0;
        let left0 = 0;
        let left1 = 0;
        if (hasChromaTop) {
          for (let i = 0; i < 4; i++) {
            top0 += recC[(cy - 1) * cW + cx + i];
            top1 += recC[(cy - 1) * cW + cx + 4 + i];
          }
        }
        if (hasChromaLeft) {
          for (let i = 0; i < 4; i++) {
            left0 += recC[(cy + i) * cW + (cx - 1)];
            left1 += recC[(cy + 4 + i) * cW + (cx - 1)];
          }
        }
        if (hasChromaLeft && hasChromaTop) preds[0] = (left0 + top0 + 4) >> 3;
        else if (hasChromaLeft) preds[0] = (left0 + 2) >> 2;
        else if (hasChromaTop) preds[0] = (top0 + 2) >> 2;

        if (hasChromaTop) preds[1] = (top1 + 2) >> 2;
        else if (hasChromaLeft) preds[1] = (left0 + 2) >> 2;

        if (hasChromaLeft) preds[2] = (left1 + 2) >> 2;
        else if (hasChromaTop) preds[2] = (top0 + 2) >> 2;

        if (hasChromaLeft && hasChromaTop) preds[3] = (left1 + top1 + 4) >> 3;
        else if (hasChromaLeft) preds[3] = (left1 + 2) >> 2;
        else if (hasChromaTop) preds[3] = (top1 + 2) >> 2;

        let sumDiff = 0;
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const p = preds[sy * 2 + sx];
            for (let y = 0; y < 4; y++) {
              const rowBase = (cy + sy * 4 + y) * cW + cx + sx * 4;
              for (let x = 0; x < 4; x++) {
                sumDiff += origC[rowBase + x] - p;
              }
            }
          }
        }
        const cDC0 = Math.round(sumDiff / 20);
        writeH264CavlcSingleCoeff(bw, cDC0, true);

        const rAdd = (cDC0 * 20 + 32) >> 6;
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const val = Math.max(0, Math.min(255, preds[sy * 2 + sx] + rAdd));
            for (let y = 0; y < 4; y++) {
              const rowBase = (cy + sy * 4 + y) * cW + cx + sx * 4;
              for (let x = 0; x < 4; x++) {
                recC[rowBase + x] = val;
              }
            }
          }
        }
      };

      encodeChromaPlane(origU, recU);
      encodeChromaPlane(origV, recV);
    }
  }

  bw.writeRbspTrailingBits();
  return rbspToEbsp(bw.toUint8Array());
}

// Fotograma P-Skip ultraligero (~10 bytes) para mantener tasa constante de 10 FPS (CFR) compatible con WhatsApp
function buildH264PSkipSliceNal(frameNum: number, pocLsb: number, totalMbs: number): Uint8Array {
  const bw = new H264BitWriter(64);
  bw.writeBits(0x41, 8); // nal_ref_idc = 2, nal_unit_type = 1 (Non-IDR reference slice)
  bw.writeUE(0);         // first_mb_in_slice = 0
  bw.writeUE(5);         // slice_type = 5 (P-slice)
  bw.writeUE(0);         // pic_parameter_set_id = 0
  bw.writeBits(frameNum & 0xff, 8);
  bw.writeBits(pocLsb & 0xff, 8);
  bw.writeBit(0);        // num_ref_idx_active_override_flag = 0
  bw.writeBit(0);        // ref_pic_list_modification_flag_l0 = 0
  bw.writeBit(0);        // adaptive_ref_pic_marking_mode_flag = 0
  bw.writeSE(0);         // slice_qp_delta = 0
  bw.writeUE(1);         // disable_deblocking_filter_idc = 1
  bw.writeUE(totalMbs);  // mb_skip_run = todos los macrobloques mantienen la imagen anterior
  bw.writeRbspTrailingBits();
  return rbspToEbsp(bw.toUint8Array());
}

function u16be(n: number): number[] {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function u32be(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function asciiBytes(str: string): number[] {
  const arr: number[] = [];
  for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i) & 0xff);
  return arr;
}

function mp4Box(type: string, ...payloads: (Uint8Array | number[])[]): Uint8Array {
  let payloadLen = 0;
  for (const p of payloads) payloadLen += p.length;
  const total = 8 + payloadLen;
  const out = new Uint8Array(total);
  out[0] = (total >>> 24) & 0xff;
  out[1] = (total >>> 16) & 0xff;
  out[2] = (total >>> 8) & 0xff;
  out[3] = total & 0xff;
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i) & 0xff;
  let offset = 8;
  for (const p of payloads) {
    if (p instanceof Uint8Array) {
      out.set(p, offset);
    } else {
      for (let i = 0; i < p.length; i++) out[offset + i] = p[i];
    }
    offset += p.length;
  }
  return out;
}

function encodeFramesToMp4Bytes(
  frames: { rgba: Uint8Array; durationMs: number }[],
  width: number,
  height: number
): Uint8Array {
  const sps = buildH264SpsNal(width, height);
  const pps = buildH264PpsNal();
  const totalMbs = (width / 16) * (height / 16);
  const tickMs = 100; // 10 FPS constantes (CFR) para compatibilidad total con WhatsApp, iOS y Android

  const sampleNalPayloads: Uint8Array[] = [];
  const syncSampleIndices: number[] = []; // Índices 1-based de los fotogramas clave IDR

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const ticks = Math.max(1, Math.round(f.durationMs / tickMs));
    const idrNal = buildH264IdrSliceNal(f.rgba, width, height, i % 2);
    const idrPrefixed = new Uint8Array(4 + idrNal.length);
    idrPrefixed[0] = (idrNal.length >>> 24) & 0xff;
    idrPrefixed[1] = (idrNal.length >>> 16) & 0xff;
    idrPrefixed[2] = (idrNal.length >>> 8) & 0xff;
    idrPrefixed[3] = idrNal.length & 0xff;
    idrPrefixed.set(idrNal, 4);
    sampleNalPayloads.push(idrPrefixed);
    syncSampleIndices.push(sampleNalPayloads.length);

    for (let t = 1; t < ticks; t++) {
      const pNal = buildH264PSkipSliceNal(t, t * 2, totalMbs);
      const pPrefixed = new Uint8Array(4 + pNal.length);
      pPrefixed[0] = (pNal.length >>> 24) & 0xff;
      pPrefixed[1] = (pNal.length >>> 16) & 0xff;
      pPrefixed[2] = (pNal.length >>> 8) & 0xff;
      pPrefixed[3] = pNal.length & 0xff;
      pPrefixed.set(pNal, 4);
      sampleNalPayloads.push(pPrefixed);
    }
  }

  const totalSamples = sampleNalPayloads.length;
  const totalDurationMs = totalSamples * tickMs;
  const timescale = 1000; // 1 unidad = 1 ms

  const ftyp = mp4Box(
    'ftyp',
    asciiBytes('isom'),
    u32be(0x00000200),
    asciiBytes('isomiso2avc1mp41')
  );

  const buildMoov = (mdatDataStartOffset: number) => {
    const sampleOffsets: number[] = [];
    const sampleSizes: number[] = [];
    let runningOffset = mdatDataStartOffset;

    for (const sp of sampleNalPayloads) {
      sampleOffsets.push(runningOffset);
      sampleSizes.push(sp.length);
      runningOffset += sp.length;
    }

    const mvhd = mp4Box(
      'mvhd',
      u32be(0), // version & flags
      u32be(0), // creation_time
      u32be(0), // modification_time
      u32be(timescale),
      u32be(totalDurationMs),
      u32be(0x00010000), // rate 1.0
      u16be(0x0100),     // volume 1.0
      new Uint8Array(10),
      u32be(0x00010000), u32be(0), u32be(0),
      u32be(0), u32be(0x00010000), u32be(0),
      u32be(0), u32be(0), u32be(0x40000000),
      new Uint8Array(24),
      u32be(2) // next_track_ID
    );

    const tkhd = mp4Box(
      'tkhd',
      u32be(0x00000003), // flags: track_enabled | track_in_movie
      u32be(0),
      u32be(0),
      u32be(1), // track_ID = 1
      u32be(0),
      u32be(totalDurationMs),
      new Uint8Array(8),
      u16be(0),
      u16be(0),
      u16be(0),
      u16be(0),
      u32be(0x00010000), u32be(0), u32be(0),
      u32be(0), u32be(0x00010000), u32be(0),
      u32be(0), u32be(0), u32be(0x40000000),
      u32be(width << 16),
      u32be(height << 16)
    );

    const mdhd = mp4Box(
      'mdhd',
      u32be(0),
      u32be(0),
      u32be(0),
      u32be(timescale),
      u32be(totalDurationMs),
      u16be(0x55c4),
      u16be(0)
    );

    const hdlr = mp4Box(
      'hdlr',
      u32be(0),
      u32be(0),
      asciiBytes('vide'),
      new Uint8Array(12),
      asciiBytes('VideoHandler\0')
    );

    const vmhd = mp4Box('vmhd', u32be(0x00000001), new Uint8Array(8));
    const dref = mp4Box('dref', u32be(0), u32be(1), mp4Box('url ', u32be(0x00000001)));
    const dinf = mp4Box('dinf', dref);

    const avcC = mp4Box(
      'avcC',
      [1, sps[1], sps[2], sps[3], 0xff, 0xe1],
      u16be(sps.length),
      sps,
      [1],
      u16be(pps.length),
      pps
    );

    const avc1 = mp4Box(
      'avc1',
      new Uint8Array(6),
      u16be(1),
      new Uint8Array(16),
      u16be(width),
      u16be(height),
      u32be(0x00480000),
      u32be(0x00480000),
      u32be(0),
      u16be(1),
      new Uint8Array(32),
      u16be(0x0018),
      u16be(0xffff),
      avcC
    );

    const stsd = mp4Box('stsd', u32be(0), u32be(1), avc1);

    // Entrada única CFR (10 FPS constantes)
    const stts = mp4Box('stts', u32be(0), u32be(1), u32be(totalSamples), u32be(tickMs));

    const stssEntries: number[] = [];
    for (const idx of syncSampleIndices) {
      stssEntries.push(...u32be(idx));
    }
    const stss = mp4Box('stss', u32be(0), u32be(syncSampleIndices.length), stssEntries);

    const stsc = mp4Box('stsc', u32be(0), u32be(1), u32be(1), u32be(1), u32be(1));

    const stszEntries: number[] = [];
    for (const sz of sampleSizes) {
      stszEntries.push(...u32be(sz));
    }
    const stsz = mp4Box('stsz', u32be(0), u32be(0), u32be(sampleSizes.length), stszEntries);

    const stcoEntries: number[] = [];
    for (const off of sampleOffsets) {
      stcoEntries.push(...u32be(off));
    }
    const stco = mp4Box('stco', u32be(0), u32be(sampleOffsets.length), stcoEntries);

    const stbl = mp4Box('stbl', stsd, stts, stss, stsc, stsz, stco);
    const minf = mp4Box('minf', vmhd, dinf, stbl);
    const mdia = mp4Box('mdia', mdhd, hdlr, minf);
    const trak = mp4Box('trak', tkhd, mdia);
    return mp4Box('moov', mvhd, trak);
  };

  // Estructura Faststart (ftyp -> moov -> mdat) para reproducción y carga instantánea en WhatsApp
  const dummyMoov = buildMoov(0);
  const mdatDataStartOffset = ftyp.length + dummyMoov.length + 8;
  const moov = buildMoov(mdatDataStartOffset);
  const mdat = mp4Box('mdat', ...sampleNalPayloads);

  const finalMp4 = new Uint8Array(ftyp.length + moov.length + mdat.length);
  finalMp4.set(ftyp, 0);
  finalMp4.set(moov, ftyp.length);
  finalMp4.set(mdat, ftyp.length + moov.length);
  return finalMp4;
}

/* ==========================================================
   DEFINICIÓN DE MÉTRICAS CONFIGURABLES PARA EL GIF
========================================================== */
interface GifMetricConfigOption {
  key: string;
  label: string;
  shortLabel: string;
  category: 'general' | 'strength' | 'body';
  icon: any;
  colorHex: string;
  rgb: [number, number, number];
}

function ProgressPhotosSection({
  date,
  setDate,
  dayPhotos,
  photoLogs,
  weightLogs,
  measurementLogs,
  foodLogs,
  ingredients,
  exercises,
  workoutLogs,
  isFullscreen,
  onSetFullscreen,
  onSavePhoto,
  onDeletePhoto,
}: {
  date: Date;
  setDate: (d: Date) => void;
  dayPhotos: ProgressPhoto[];
  photoLogs: Record<string, ProgressPhoto[]>;
  weightLogs: Record<string, number>;
  measurementLogs: Record<string, DayMeasurements>;
  foodLogs: Record<string, MealBlock[]>;
  ingredients: Ingredient[];
  exercises: Exercise[];
  workoutLogs: Record<string, WorkoutExercise[]>;
  isFullscreen: boolean;
  onSetFullscreen: (fs: boolean) => void;
  onSavePhoto: (angle: 'front' | 'side' | 'back', uri: string) => void;
  onDeletePhoto: (photoId: string) => void;
}) {
  // Modal para escoger Cámara o Galería al pulsar cualquiera de los 3 botones
  const activePaletteId = useStore((s) => s.activePaletteId);
  const customPalettes = useStore((s) => s.customPalettes);
  const palette = getActivePalette({ activePaletteId, customPalettes });
  const bodyFatLogs = useStore((s) => s.bodyFatLogs ?? EMPTY_NUMBER_RECORD);
  const { alertConfig, showAlert, hideAlert } = useCustomAlert();

  const [activeAngleModal, setActiveAngleModal] = useState<'front' | 'side' | 'back' | null>(null);

  // Estado del Proyector de Avance (Filtro de ángulo, fotograma actual, reproducción GIF y velocidad)
  const [projectorFilter, setProjectorFilter] = useState<PhotoAngleFilter>('front');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlayingGif, setIsPlayingGif] = useState<boolean>(false);
  const [gifSpeedIdx, setGifSpeedIdx] = useState<number>(1); // 1x por defecto
  const [speedDropdownOpen, setSpeedDropdownOpen] = useState<boolean>(false);
  const [exportingAction, setExportingAction] = useState<'save' | 'share' | null>(null);

  // Configuración de métricas visibles en el GIF (por defecto: Peso, Press Pecho, Calorías)
  const [selectedMetricKeys, setSelectedMetricKeys] = useState<string[]>([
    'weight',
    'ex:ex-bench',
    'calories',
  ]);
  const [edgeDelaySeconds, setEdgeDelaySeconds] = useState<number>(2); // Pausa inicial y final configurable (2s por defecto)
  const [metricsModalOpen, setMetricsModalOpen] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);

  // Catálogo completo de métricas configurables (Peso/Nutrición, Fuerza/Ejercicios y Medidas Corporales)
  // Utiliza estrictamente la paleta elegida para mantener una estética armónica, delicada y profesional
  const availableMetricOptions = React.useMemo<GifMetricConfigOption[]>(() => {
    const primaryHex = palette.primary || '#8B5CF6';
    const secondaryHex = palette.secondary || '#EC4899';
    const primaryRgb = hexToRgbTuple(primaryHex);
    const secondaryRgb = hexToRgbTuple(secondaryHex);

    const baseOptions: GifMetricConfigOption[] = [
      {
        key: 'weight',
        label: 'Peso Corporal',
        shortLabel: 'Peso',
        category: 'general',
        icon: 'scale-outline',
        colorHex: primaryHex,
        rgb: primaryRgb,
      },
      {
        key: 'body_fat',
        label: '% Grasa Corporal',
        shortLabel: '% Grasa',
        category: 'general',
        icon: 'water-outline',
        colorHex: secondaryHex,
        rgb: secondaryRgb,
      },
      {
        key: 'calories',
        label: 'Calorías del Día',
        shortLabel: 'Calorías',
        category: 'general',
        icon: 'flame-outline',
        colorHex: primaryHex,
        rgb: primaryRgb,
      },
      {
        key: 'protein',
        label: 'Proteína del Día',
        shortLabel: 'Proteína',
        category: 'general',
        icon: 'nutrition-outline',
        colorHex: secondaryHex,
        rgb: secondaryRgb,
      },
      {
        key: 'carbs',
        label: 'Carbohidratos',
        shortLabel: 'Carbos',
        category: 'general',
        icon: 'leaf-outline',
        colorHex: primaryHex,
        rgb: primaryRgb,
      },
      {
        key: 'fat',
        label: 'Grasas',
        shortLabel: 'Grasas',
        category: 'general',
        icon: 'water-outline',
        colorHex: secondaryHex,
        rgb: secondaryRgb,
      },
    ];

    const exerciseShortMap: Record<string, string> = {
      'ex-bench': 'Press Pecho',
      'ex-squat': 'Sentadilla',
      'ex-deadlift': 'Peso Muerto',
      'ex-pullup': 'Dominadas',
      'ex-military': 'Press Militar',
      'ex-curl': 'Curl Bíceps',
      'ex-dips': 'Fondos',
      'ex-press': 'Prensa Pierna',
    };

    const strengthOptions: GifMetricConfigOption[] = [
      ...exercises.map((ex) => ({
        key: `ex:${ex.id}`,
        label: `${ex.name} (${ex.muscleGroup})`,
        shortLabel: exerciseShortMap[ex.id] || ex.name.slice(0, 14),
        category: 'strength' as const,
        icon: 'barbell-outline',
        colorHex: secondaryHex,
        rgb: secondaryRgb,
      })),
      {
        key: 'workout_vol',
        label: 'Volumen Total Entreno',
        shortLabel: 'Vol. Entreno',
        category: 'strength',
        icon: 'trending-up-outline',
        colorHex: primaryHex,
        rgb: primaryRgb,
      },
    ];

    const bodyOptions: GifMetricConfigOption[] = CHARTABLE_PARTS.map((pKey) => {
      const info = BODY_PARTS_INFO[pKey];
      return {
        key: `part:${pKey}`,
        label: `Medida: ${info.label}`,
        shortLabel: info.shortLabel,
        category: 'body' as const,
        icon: info.icon,
        colorHex: primaryHex,
        rgb: primaryRgb,
      };
    });

    return [...baseOptions, ...strengthOptions, ...bodyOptions];
  }, [exercises, palette.primary, palette.secondary]);

  const toggleMetricKey = (k: string) => {
    setSelectedMetricKeys((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
    );
  };

  // Resuelve las métricas seleccionadas vinculadas directamente a la fecha (dateStr) de cada foto
  const resolveMetricsForDate = React.useCallback(
    (targetDateStr: string): GifResolvedMetric[] => {
      const sortedWeightDates = Object.keys(weightLogs).sort();
      const sortedFoodDates = Object.keys(foodLogs).sort();
      const sortedWorkoutDates = Object.keys(workoutLogs).sort();
      const sortedMeasureDates = Object.keys(measurementLogs).sort();

      // Auxiliar: busca el valor en la fecha exacta de la foto, o el último registrado en o antes de esa fecha
      const findLatestOnOrBefore = <T,>(
        sortedDates: string[],
        getter: (d: string) => T | undefined
      ): T | undefined => {
        const exact = getter(targetDateStr);
        if (exact !== undefined) return exact;
        let best: T | undefined;
        for (const d of sortedDates) {
          if (d <= targetDateStr) {
            const v = getter(d);
            if (v !== undefined) best = v;
          }
        }
        return best;
      };

      const resolved: GifResolvedMetric[] = [];

      for (const mKey of selectedMetricKeys) {
        const opt = availableMetricOptions.find((o) => o.key === mKey);
        if (!opt) continue;

        if (mKey === 'weight') {
          const w = findLatestOnOrBefore(sortedWeightDates, (d) =>
            weightLogs[d] !== undefined && weightLogs[d] > 0 ? weightLogs[d] : undefined
          );
          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: w !== undefined ? `${w} kg` : '-- kg',
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        } else if (mKey === 'body_fat') {
          const sortedFatDates = Object.keys(bodyFatLogs || {}).sort();
          const f = findLatestOnOrBefore(sortedFatDates, (d) =>
            bodyFatLogs?.[d] !== undefined && bodyFatLogs[d] > 0 ? bodyFatLogs[d] : undefined
          );
          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: f !== undefined ? `${f}%` : '--%',
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        } else if (mKey === 'calories' || mKey === 'protein' || mKey === 'carbs' || mKey === 'fat') {
          const dayMeals = findLatestOnOrBefore(sortedFoodDates, (d) => {
            const meals = foodLogs[d];
            if (!meals || meals.length === 0) return undefined;
            const tot = meals.reduce(
              (acc, mb) => addMacros(acc, itemsTotal(mb.items, ingredients)),
              ZERO
            );
            return tot.kcal > 0 ? tot : undefined;
          });

          let valStr = '--';
          if (dayMeals) {
            if (mKey === 'calories') valStr = `${Math.round(dayMeals.kcal)} kcal`;
            else if (mKey === 'protein') valStr = `${Math.round(dayMeals.protein)} g`;
            else if (mKey === 'carbs') valStr = `${Math.round(dayMeals.carbs)} g`;
            else if (mKey === 'fat') valStr = `${Math.round(dayMeals.fat)} g`;
          } else {
            valStr = mKey === 'calories' ? '-- kcal' : '-- g';
          }

          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: valStr,
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        } else if (mKey === 'workout_vol') {
          const vol = findLatestOnOrBefore(sortedWorkoutDates, (d) => {
            const list = workoutLogs[d];
            if (!list || list.length === 0) return undefined;
            let totalVol = 0;
            for (const we of list) {
              for (const sItem of we.sets) {
                totalVol += (sItem.weight || 0) * (sItem.reps || 0);
              }
            }
            return totalVol > 0 ? Math.round(totalVol) : undefined;
          });

          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: vol !== undefined ? `${vol} kg` : '-- kg',
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        } else if (mKey.startsWith('ex:')) {
          const exId = mKey.slice(3);
          const bestSet = findLatestOnOrBefore(sortedWorkoutDates, (d) => {
            const list = workoutLogs[d];
            if (!list) return undefined;
            const found = list.find((we) => we.exerciseId === exId);
            if (!found || !found.sets.length) return undefined;
            let maxW = 0;
            let repsAtMax = 0;
            for (const st of found.sets) {
              const w = st.weight || 0;
              if (w > maxW) {
                maxW = w;
                repsAtMax = st.reps || 0;
              }
            }
            return maxW > 0 ? { maxW, repsAtMax } : undefined;
          });

          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: bestSet
              ? bestSet.repsAtMax > 0
                ? `${bestSet.maxW} kg x${bestSet.repsAtMax}`
                : `${bestSet.maxW} kg`
              : '-- kg',
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        } else if (mKey.startsWith('part:')) {
          const pKey = mKey.slice(5) as BodyPartKey;
          const pVal = findLatestOnOrBefore(sortedMeasureDates, (d) => {
            const v = measurementLogs[d]?.[pKey];
            return typeof v === 'number' && v > 0 ? v : undefined;
          });

          resolved.push({
            key: mKey,
            label: opt.shortLabel,
            valueText: pVal !== undefined ? `${pVal} cm` : '-- cm',
            colorHex: opt.colorHex,
            rgb: opt.rgb,
          });
        }
      }

      return resolved;
    },
    [
      selectedMetricKeys,
      availableMetricOptions,
      weightLogs,
      foodLogs,
      ingredients,
      workoutLogs,
      measurementLogs,
      bodyFatLogs,
    ]
  );

  // Construye la lista ordenada de PRIMERA a ÚLTIMA según el filtro seleccionado, vinculando cada foto a las métricas de su fecha
  const projectedFrames = React.useMemo(() => {
    const angleOrder: Record<'front' | 'side' | 'back', number> = {
      front: 0,
      side: 1,
      back: 2,
    };

    const sortedDateKeys = Object.keys(photoLogs).sort(); // Orden cronológico: más antigua -> más reciente
    const list: {
      id: string;
      uri: string;
      angle: 'front' | 'side' | 'back';
      dateStr: string;
      formattedDate: string;
      dayNumber: number;
      metrics: GifResolvedMetric[];
    }[] = [];

    const monthNames = [
      'ENE',
      'FEB',
      'MAR',
      'ABR',
      'MAY',
      'JUN',
      'JUL',
      'AGO',
      'SEP',
      'OCT',
      'NOV',
      'DIC',
    ];

    let uniqueDayCount = 0;

    for (const dStr of sortedDateKeys) {
      const entries = photoLogs[dStr] || [];
      if (!entries.length) continue;

      const filtered = entries
        .filter((p) => (projectorFilter === 'all' ? true : p.angle === projectorFilter))
        .sort((a, b) => angleOrder[a.angle] - angleOrder[b.angle]);

      if (filtered.length === 0) continue;
      uniqueDayCount += 1;

      // Todas las fotos del mismo día (ej. 3 fotos del Día 1) comparten las métricas de esa fecha (dStr)
      const dayMetrics = resolveMetricsForDate(dStr);

      for (const item of filtered) {
        const [y, m, d] = dStr.split('-');
        const mLabel = monthNames[(parseInt(m, 10) || 1) - 1] || '';
        list.push({
          id: `${dStr}_${item.id}`,
          uri: item.uri,
          angle: item.angle,
          dateStr: dStr,
          formattedDate: `${parseInt(d, 10)} ${mLabel} ${y}`,
          dayNumber: uniqueDayCount,
          metrics: dayMetrics,
        });
      }
    }

    return list;
  }, [photoLogs, projectorFilter, resolveMetricsForDate]);

  // Ajusta el índice si cambia el filtro o la cantidad de fotos
  useEffect(() => {
    setIsPlayingGif(false);
    if (projectedFrames.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= projectedFrames.length) {
      setCurrentIndex(projectedFrames.length - 1);
    }
  }, [projectorFilter, projectedFrames.length]);

  const safeIndex =
    projectedFrames.length > 0
      ? Math.min(currentIndex, projectedFrames.length - 1)
      : 0;
  const activeFrame = projectedFrames[safeIndex];

  // Temporizador para el modo de proyección tipo GIF con delay configurable al iniciar y al finalizar
  useEffect(() => {
    if (!isPlayingGif || projectedFrames.length <= 1) {
      return;
    }
    const isFirstFrame = safeIndex === 0;
    const isLastFrame = safeIndex === projectedFrames.length - 1;
    const baseMs = GIF_SPEEDS[gifSpeedIdx]?.ms || 550;
    const delayForCurrentFrame =
      (isFirstFrame || isLastFrame) && edgeDelaySeconds > 0
        ? edgeDelaySeconds * 1000
        : baseMs;

    const timer = setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % projectedFrames.length);
    }, delayForCurrentFrame);

    return () => clearTimeout(timer);
  }, [isPlayingGif, projectedFrames.length, gifSpeedIdx, safeIndex, edgeDelaySeconds]);

  // Captura de foto con la Cámara del dispositivo
  const handleTakePhotoWithCamera = async (angle: 'front' | 'side' | 'back') => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showAlert(
          'Permiso de cámara 📸',
          'Por favor autoriza el acceso a la cámara en los ajustes de tu dispositivo para tomar tu foto de progreso.',
          'warning'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        onSavePhoto(angle, uri);
        setActiveAngleModal(null);
        // Sincronizar filtro del proyector para ver la foto recién tomada
        if (projectorFilter !== 'all' && projectorFilter !== angle) {
          setProjectorFilter(angle);
        }
      }
    } catch {
      showAlert('Error ⚠️', 'No se pudo abrir la cámara en este dispositivo.', 'error');
    }
  };

  // Selección de foto desde la Galería del dispositivo
  const handlePickFromGallery = async (angle: 'front' | 'side' | 'back') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showAlert(
          'Permiso de galería 🖼️',
          'Por favor autoriza el acceso a tus fotos para elegir una imagen de tu galería.',
          'warning'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        onSavePhoto(angle, uri);
        setActiveAngleModal(null);
        if (projectorFilter !== 'all' && projectorFilter !== angle) {
          setProjectorFilter(angle);
        }
      }
    } catch {
      showAlert('Error ⚠️', 'No se pudo abrir la galería de fotos.', 'error');
    }
  };

  const stepPrev = () => {
    setIsPlayingGif(false);
    if (projectedFrames.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + projectedFrames.length) % projectedFrames.length);
  };

  const stepNext = () => {
    setIsPlayingGif(false);
    if (projectedFrames.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % projectedFrames.length);
  };

  const toggleGifPlayback = () => {
    if (projectedFrames.length <= 1) {
      showAlert(
        'Añade más fotos 📸',
        'Registra al menos 2 fotos en este filtro para reproducir la animación de avance tipo GIF.',
        'info'
      );
      return;
    }
    setIsPlayingGif((prev) => !prev);
  };

  // Genera un archivo de video .mp4 (H.264 / AVC1) con las métricas integradas y 2s de delay al inicio y al final
  const generateProgressVideoFile = async (): Promise<{ uri: string; bytes: Uint8Array } | null> => {
    if (projectedFrames.length === 0) {
      showAlert('Sin fotos 📸', 'Primero añade fotos de progreso para poder exportar tu video.', 'warning');
      return null;
    }

    // Ceder un ciclo al hilo de UI para que el estado de carga ("Preparando..." / "Creando Video...") se pinte de inmediato
    await new Promise((resolve) => setTimeout(resolve, 35));

    const jpeg = require('jpeg-js');
    const delayMs = GIF_SPEEDS[gifSpeedIdx]?.ms || 550;
    // Dimensiones múltiplos exactos de 16 para macrobloques H.264 (44x60 macrobloques = 704x960)
    const targetW = 704;
    const targetH = 960;

    const preparedFrames: { rgba: Uint8Array; durationMs: number }[] = [];

    for (let i = 0; i < projectedFrames.length; i++) {
      const frame = projectedFrames[i];
      const manipulated = await manipulateAsync(
        frame.uri,
        [{ resize: { width: targetW, height: targetH } }],
        { compress: 0.92, format: SaveFormat.JPEG, base64: true }
      );

      if (!manipulated.base64) continue;
      const jpgBytes = base64ToUint8Array(manipulated.base64);
      const decoded = jpeg.decode(jpgBytes, { useTArray: true, formatAsRGBA: true });

      const isFirst = i === 0;
      const isLast = i === projectedFrames.length - 1;

      // Estampar Fecha y Métricas integradas cinematográficamente en el fotograma (sin lado ni texto inicio/final)
      burnVideoMetricsOntoRgbaFrame(decoded.data, decoded.width, decoded.height, {
        formattedDate: frame.formattedDate,
        metrics: frame.metrics,
      });

      // Pausa configurable al iniciar y al finalizar
      const frameDurationMs =
        (isFirst || isLast) && edgeDelaySeconds > 0
          ? edgeDelaySeconds * 1000
          : delayMs;
      preparedFrames.push({
        rgba: decoded.data,
        durationMs: frameDurationMs,
      });

      // Pequeña pausa entre fotogramas para mantener la UI fluida
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    if (preparedFrames.length === 0) return null;

    const mp4Bytes = encodeFramesToMp4Bytes(preparedFrames, targetW, targetH);

    if (Platform.OS === 'web') {
      return { uri: '', bytes: mp4Bytes };
    }

    const fileName = `evolve_avance_${projectorFilter}_${Date.now()}.mp4`;
    const outFile = new File(Paths.cache, fileName);
    outFile.writeSync(mp4Bytes);
    return { uri: outFile.uri, bytes: mp4Bytes };
  };

  // Guardar el Video .mp4 en la galería del dispositivo
  const handleSaveGifToDevice = async () => {
    if (exportingAction) return;
    try {
      setIsPlayingGif(false);
      setExportingAction('save');
      const generated = await generateProgressVideoFile();
      if (!generated) return;

      if (Platform.OS === 'web') {
        const blob = new Blob([generated.bytes as any], { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `evolve_avance_${projectorFilter}.mp4`;
        a.click();
        URL.revokeObjectURL(url);
        setShareModalOpen(false);
        showAlert('¡Video Descargado! 🎬', 'El video MP4 con tus métricas se descargó en tu dispositivo.', 'success');
        return;
      }

      const perm = await requestMediaLibrarySavePerm();
      if (!perm.granted) {
        showAlert(
          'Permiso requerido 📸',
          'Autoriza el acceso a tu galería para poder guardar el video en tu dispositivo.',
          'warning'
        );
        return;
      }

      await Asset.create(generated.uri);
      setShareModalOpen(false);
      showAlert(
        '¡Video Guardado! 🎬',
        `Se guardó tu video MP4 con las métricas integradas (${projectedFrames.length} fotos, pausa de ${edgeDelaySeconds}s y velocidad ${GIF_SPEEDS[gifSpeedIdx]?.label}).`,
        'success'
      );
    } catch {
      showAlert('Error al guardar ⚠️', 'No se pudo guardar el video en el dispositivo.', 'error');
    } finally {
      setExportingAction(null);
    }
  };

  // Enviar el Video .mp4 por WhatsApp o compartir con otras apps
  const handleShareGifWhatsApp = async () => {
    if (exportingAction) return;
    try {
      setIsPlayingGif(false);
      setExportingAction('share');
      const generated = await generateProgressVideoFile();
      if (!generated) return;

      if (Platform.OS === 'web') {
        showAlert(
          'Modo Web 🌐',
          'En navegador web usa el botón "Guardar Video" para descargarlo y adjuntarlo en WhatsApp Web.',
          'info'
        );
        return;
      }

      const available = await Sharing.isAvailableAsync();
      if (!available) {
        showAlert('No disponible ⚠️', 'La función de compartir no está disponible en este dispositivo.', 'warning');
        return;
      }

      setShareModalOpen(false);
      await Sharing.shareAsync(generated.uri, {
        mimeType: 'video/mp4',
        dialogTitle: 'Enviar video de progreso por WhatsApp',
        UTI: 'public.mpeg-4',
      });
    } catch {
      showAlert('Error al compartir ⚠️', 'No se pudo abrir el menú para enviar el video por WhatsApp.', 'error');
    } finally {
      setExportingAction(null);
    }
  };

  const selectedModalAngleInfo = activeAngleModal
    ? PHOTO_ANGLES.find((a) => a.key === activeAngleModal) || PHOTO_ANGLES[0]
    : null;
  const selectedModalExistingPhoto = activeAngleModal
    ? dayPhotos.find((p) => p.angle === activeAngleModal)
    : undefined;

  // Renderiza el panel selector de métricas (funciona tanto en vista normal como dentro de Pantalla Completa)
  const renderMetricsConfigCard = () => (
    <Pressable
      style={measureStyles.modalBackdropOverlay}
      onPress={() => setMetricsModalOpen(false)}
    >
      <Pressable
        style={[measureStyles.modalDialogCard, { maxHeight: '84%', paddingBottom: 16 }]}
        onPress={(e) => e.stopPropagation()}
      >
        <View style={measureStyles.modalHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={[measureStyles.modalIconCircle, { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) }]}>
              <Ionicons name="stats-chart" size={19} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={measureStyles.modalTitle}>Métricas del Video</Text>
              <Text style={measureStyles.modalSubtitle}>
                Se actualizan según la fecha de cada foto y se integran en el video al descargar/enviar
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setMetricsModalOpen(false)}
            style={measureStyles.modalCloseBtn}
            hitSlop={10}
          >
            <Ionicons name="close" size={22} color={C.sub} />
          </Pressable>
        </View>

        <ScrollView
          style={{ marginTop: 10, maxHeight: 420 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Configuración de Pausa / Tiempo de espera al inicio y al final */}
          <View style={{ marginBottom: 14 }}>
            <Text style={measureStyles.selectorSectionHint}>
              TIEMPO DE ESPERA (PAUSA AL INICIO Y FINAL)
            </Text>
            <View style={measureStyles.metricsConfigChipsWrap}>
              {EDGE_DELAY_OPTIONS.map((opt) => {
                const active = edgeDelaySeconds === opt.val;
                return (
                  <Pressable
                    key={opt.val}
                    onPress={() => setEdgeDelaySeconds(opt.val)}
                    style={({ pressed }) => [
                      measureStyles.metricConfigChip,
                      active && {
                        backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.1),
                        borderColor: palette.primary,
                      },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <Ionicons
                      name={active ? 'time' : 'time-outline'}
                      size={14}
                      color={active ? palette.primary : C.subMuted}
                    />
                    <Text
                      style={[
                        measureStyles.metricConfigChipText,
                        active && { color: palette.primary, fontWeight: '800' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {[
            { key: 'general', title: 'Peso y Nutrición (Comida)' },
            { key: 'strength', title: 'Fuerza y Ejercicios (Entreno)' },
            { key: 'body', title: 'Medidas Corporales (cm)' },
          ].map((cat) => {
            const catItems = availableMetricOptions.filter((o) => o.category === cat.key);
            return (
              <View key={cat.key} style={{ marginBottom: 14 }}>
                <Text style={measureStyles.selectorSectionHint}>{cat.title.toUpperCase()}</Text>
                <View style={measureStyles.metricsConfigChipsWrap}>
                  {catItems.map((opt) => {
                    const active = selectedMetricKeys.includes(opt.key);
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => toggleMetricKey(opt.key)}
                        style={({ pressed }) => [
                          measureStyles.metricConfigChip,
                          active && {
                            backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.1),
                            borderColor: palette.primary,
                          },
                          pressed && s.btnPressed,
                        ]}
                      >
                        <Ionicons
                          name={active ? 'checkbox' : 'square-outline'}
                          size={15}
                          color={active ? palette.primary : C.subMuted}
                        />
                        <Text
                          style={[
                            measureStyles.metricConfigChipText,
                            active && { color: palette.primary, fontWeight: '800' },
                          ]}
                        >
                          {opt.shortLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>

        <View style={{ marginTop: 10 }}>
          <PrimaryButton
            icon="checkmark-circle"
            label={`Listo (${selectedMetricKeys.length} métricas activas)`}
            onPress={() => setMetricsModalOpen(false)}
          />
        </View>
      </Pressable>
    </Pressable>
  );

  // Renderiza el visor interactivo del Video (reutilizable en vista normal y en Pantalla Completa)
  const renderGifViewport = (inFullscreenMode: boolean) => {
    if (!activeFrame) return null;
    const metricsCount = activeFrame.metrics.length;
    return (
      <View
        style={[
          measureStyles.projectorViewport,
          inFullscreenMode && measureStyles.projectorViewportFullscreen,
        ]}
      >
        {/* Al dar clic al video se abre/cierra la pantalla completa */}
        <Pressable
          onPress={() => onSetFullscreen(!inFullscreenMode)}
          style={StyleSheet.absoluteFill}
        >
          <Image
            source={{ uri: activeFrame.uri }}
            style={measureStyles.projectorMainImage}
            resizeMode={inFullscreenMode ? 'contain' : 'cover'}
            fadeDuration={0}
          />
        </Pressable>

        {/* Degradado superior suave integrado al video (solo en modo tarjeta) */}
        {!inFullscreenMode && (
          <LinearGradient
            colors={['rgba(7, 11, 20, 0.56)', 'transparent']}
            style={measureStyles.videoTopVignette}
            pointerEvents="none"
          />
        )}

        {/* Cápsula Superior Izquierda: Únicamente la Fecha (sin ángulo y sin texto inicio/final) */}
        <View
          style={[
            measureStyles.projectorTopLeftBadge,
            { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
          ]}
          pointerEvents="none"
        >
          <View style={[measureStyles.videoDateGlowDot, { backgroundColor: palette.primary }]} />
          <Text style={measureStyles.projectorDateText}>
            {activeFrame.formattedDate}
          </Text>
        </View>

        {/* Esquina Superior Derecha: Botón para abrir Pantalla Completa (solo en vista normal) */}
        {!inFullscreenMode && (
          <View style={measureStyles.projectorTopRightRow}>
            <Pressable
              onPress={() => onSetFullscreen(true)}
              style={({ pressed }) => [
                measureStyles.fullscreenCornerToggleBtn,
                pressed && s.btnPressed,
              ]}
            >
              <Ionicons name="expand-outline" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        )}

        {/* Degradado Cinematográfico Inferior con Tarjetas de Métricas Integradas al Video */}
        <LinearGradient
          colors={['transparent', 'rgba(8, 12, 24, 0.62)', 'rgba(8, 12, 24, 0.92)']}
          locations={[0, 0.38, 1]}
          style={measureStyles.projectorBottomHudBar}
          pointerEvents="none"
        >
          {/* Tarjetas Glassmorphic de Métricas integradas al Video */}
          {metricsCount > 0 && (
            <View style={measureStyles.gifMetricsHudGrid}>
              {activeFrame.metrics.map((m, idx) => {
                const isFullRow =
                  metricsCount === 1 ||
                  (metricsCount % 2 === 1 && idx === metricsCount - 1);
                return (
                  <View
                    key={m.key}
                    style={[
                      measureStyles.gifMetricHudPill,
                      isFullRow && { width: '100%' },
                    ]}
                  >
                    <View
                      style={[
                        measureStyles.gifMetricAccentBar,
                        { backgroundColor: m.colorHex },
                      ]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={measureStyles.gifMetricHudLabel} numberOfLines={1}>
                        {m.label.toUpperCase()}
                      </Text>
                      <Text
                        style={measureStyles.gifMetricHudValue}
                        numberOfLines={1}
                      >
                        {m.valueText}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Barra de progreso minimalista integrada al pie del video */}
          <View style={measureStyles.projectorProgressTrack}>
            <View
              style={[
                measureStyles.projectorProgressFill,
                {
                  backgroundColor: palette.primary,
                  width: `${
                    projectedFrames.length === 1
                      ? 100
                      : Math.round(((safeIndex + 1) / projectedFrames.length) * 100)
                  }%`,
                },
              ]}
            />
          </View>
        </LinearGradient>
      </View>
    );
  };

  return (
    <View style={{ marginTop: 2 }}>
      {/* 1. BOTÓN DE CALENDARIO (POR DEFECTO HOY) */}
      <DateSelector date={date} onChange={setDate} />

      {/* 2. TRES BOTONES UNO AL LADO DEL OTRO: FRENTE, PERFIL Y ESPALDA */}
      <View style={measureStyles.croquisGlassCard}>
        <LinearGradient colors={GRADIENTS.cardGlass} style={measureStyles.croquisCardGradient}>
          <View style={measureStyles.croquisHeaderRow}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                <Ionicons name="camera-outline" size={13} color={palette.primary} />
                <Text style={{ color: palette.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
                  ✦ CAPTURA DEL DÍA ✦
                </Text>
              </View>
              <Text style={measureStyles.croquisSubTitle}>
                Toca un ángulo para tomar foto con cámara o subir de galería
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', justifyContent: 'flex-start' }}>
              <Text style={{ color: palette.primary, fontSize: 16, fontWeight: '900' }}>
                {dayPhotos.length} / 3
              </Text>
              <Text style={{ color: palette.textSub, fontSize: 8.5, fontWeight: '800', letterSpacing: 0.8 }}>
                ÁNGULOS
              </Text>
            </View>
          </View>

          {/* Fila de 3 botones uno al lado del otro */}
          <View style={measureStyles.photosThreeRow}>
            {PHOTO_ANGLES.map((ang) => {
              const photo = dayPhotos.find((p) => p.angle === ang.key);
              const hasPhoto = !!photo;

              return (
                <Pressable
                  key={ang.key}
                  onPress={() => setActiveAngleModal(ang.key)}
                  style={({ pressed }) => [
                    measureStyles.photoAngleBtnCard,
                    { borderWidth: 0, shadowOpacity: 0, elevation: 0 },
                    pressed && s.btnPressed,
                  ]}
                >
                  {/* Encabezado compacto del ángulo */}
                  <View style={measureStyles.photoAngleHeaderRow}>
                    <View
                      style={[
                        measureStyles.photoAngleIconDot,
                        { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) },
                      ]}
                    >
                      <Ionicons name={ang.icon} size={12} color={palette.primary} />
                    </View>
                    <Text style={measureStyles.photoAngleTitle} numberOfLines={1}>
                      {ang.label}
                    </Text>
                  </View>

                  {/* Contenido del botón: Miniatura si ya hay foto o estado de captura */}
                  {hasPhoto ? (
                    <View style={measureStyles.photoThumbPreviewBox}>
                      <Image
                        source={{ uri: photo.uri }}
                        style={measureStyles.photoThumbImage}
                        resizeMode="cover"
                        fadeDuration={0}
                      />
                      <View style={measureStyles.photoThumbSavedBadge}>
                        <Ionicons name="checkmark-circle" size={13} color={palette.primary} />
                        <Text style={measureStyles.photoThumbSavedText}>Lista</Text>
                      </View>
                      <View style={[measureStyles.photoThumbEditCorner, { backgroundColor: palette.primary }]}>
                        <Ionicons name="camera" size={12} color="#FFFFFF" />
                      </View>
                    </View>
                  ) : (
                    <View
                      style={[
                        measureStyles.photoAngleEmptySlot,
                        {
                          borderColor: getPaletteColorWithAlpha(palette.primary, 0.5),
                          backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.04),
                        },
                      ]}
                    >
                      <View
                        style={[
                          measureStyles.photoAngleCameraOrb,
                          { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) },
                        ]}
                      >
                        <Ionicons name="camera" size={20} color={palette.primary} />
                      </View>
                      <Text style={[measureStyles.photoAngleActionText, { color: palette.primary }]}>+ Foto</Text>
                      <Text style={measureStyles.photoAngleSubHint} numberOfLines={1}>
                        Cámara / Galería
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>
      </View>

      {/* 3. PROYECTOR DE AVANCE FÍSICO (ORDEN DE PRIMERAS A ÚLTIMAS + MODO GIF) */}
      <View style={measureStyles.croquisGlassCard}>
        <LinearGradient colors={GRADIENTS.cardGlass} style={measureStyles.croquisCardGradient}>
          {/* Cabecera del Proyector */}
          <View style={measureStyles.projectorHeaderRow}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                <Ionicons name="film-outline" size={12} color={palette.primary} />
                <Text style={[measureStyles.chartTagText, { color: palette.primary }]}>✦ PROYECCIÓN CRONOLÓGICA ✦</Text>
              </View>
              <Text style={[measureStyles.chartTitle, palette.isDark && { color: '#FFFFFF' }]}>Avance en Video</Text>
              <Text style={measureStyles.croquisSubTitle}>
                Toca el video para pantalla completa • Pausa de 2s al inicio y al final
              </Text>
            </View>

            {/* Indicador de total de fotos en la secuencia: sin borde y en la esquina superior derecha */}
            <View style={{ alignItems: 'flex-end', justifyContent: 'flex-start' }}>
              <Text style={{ color: palette.primary, fontSize: 16, fontWeight: '900' }}>{projectedFrames.length}</Text>
              <Text style={{ color: palette.textSub, fontSize: 8.5, fontWeight: '800', letterSpacing: 0.7 }}>FOTOS</Text>
            </View>
          </View>

          {/* Selector de Ángulo a Proyectar: Frente | Perfil | Espalda | Todas */}
          <View style={measureStyles.projectorFilterBar}>
            {PROJECTOR_FILTER_OPTIONS.map((opt) => {
              const active = projectorFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setProjectorFilter(opt.key)}
                  style={({ pressed }) => [
                    measureStyles.projectorFilterPill,
                    active && {
                      backgroundColor: palette.primary,
                      shadowColor: palette.primary,
                      shadowOpacity: 0.28,
                      shadowRadius: 5,
                      elevation: 2,
                    },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={13}
                    color={active ? '#FFFFFF' : palette.textSub}
                  />
                  <Text
                    style={[
                      measureStyles.projectorFilterText,
                      active && measureStyles.projectorFilterTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Barra de Configuración Rápida: Configurar Métricas y Compartir */}
          <View style={measureStyles.gifQuickConfigRow}>
            <Pressable
              onPress={() => setMetricsModalOpen(true)}
              style={({ pressed }) => [
                measureStyles.gifMetricsConfigBtn,
                { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
                pressed && s.btnPressed,
              ]}
            >
              <Ionicons name="options-outline" size={15} color={palette.primary} />
              <Text style={[measureStyles.gifMetricsConfigBtnText, { color: palette.primary }]}>
                Configurar métricas ({selectedMetricKeys.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setShareModalOpen(true)}
              disabled={projectedFrames.length === 0}
              style={({ pressed }) => [
                measureStyles.gifFullscreenOpenBtn,
                projectedFrames.length === 0 && { opacity: 0.5 },
                pressed && s.btnPressed,
              ]}
            >
              <Ionicons name="share-social-outline" size={15} color="#EC4899" />
              <Text style={measureStyles.gifFullscreenOpenBtnText}>
                Compartir
              </Text>
            </Pressable>
          </View>

          {/* Escenario de Proyección */}
          {projectedFrames.length === 0 ? (
            <View
              style={[
                measureStyles.projectorEmptyStage,
                { borderColor: getPaletteColorWithAlpha(palette.primary, 0.4) },
              ]}
            >
              <View
                style={[
                  measureStyles.emptyStateIconCircle,
                  { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) },
                ]}
              >
                <Ionicons name="images-outline" size={26} color={palette.primary} />
              </View>
              <Text style={measureStyles.emptyStateTitle}>
                Sin fotos para proyectar ({PROJECTOR_FILTER_OPTIONS.find((o) => o.key === projectorFilter)?.label})
              </Text>
              <Text style={measureStyles.emptyStateSubtitle}>
                Registra tus fotos de Frente, Perfil o Espalda usando los 3 botones de arriba en distintas fechas para ver tu transformación física paso a paso o en tipo GIF.
              </Text>
              <Pressable
                onPress={() =>
                  setActiveAngleModal(projectorFilter === 'all' ? 'front' : projectorFilter)
                }
                style={({ pressed }) => [
                  measureStyles.emptyAddBtn,
                  { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
                  pressed && s.btnPressed,
                ]}
              >
                <Ionicons name="camera-outline" size={14} color={palette.primary} />
                <Text style={[measureStyles.emptyAddBtnText, { color: palette.primary }]}>Subir primera foto ahora</Text>
              </Pressable>
            </View>
          ) : (
            <View style={measureStyles.projectorStageContainer}>
              {/* Visor Principal de la Imagen Proyectada */}
              {renderGifViewport(false)}

              {/* Controles de Reproducción Tipo GIF y Paso a Paso */}
              <View style={measureStyles.projectorControlsBar}>
                {/* Botón Anterior (Pasar una por una) */}
                <Pressable
                  onPress={stepPrev}
                  disabled={projectedFrames.length <= 1}
                  style={({ pressed }) => [
                    measureStyles.stepControlBtn,
                    {
                      backgroundColor: 'transparent',
                      borderWidth: 1.2,
                      borderColor: palette.secondary || palette.primary,
                    },
                    projectedFrames.length <= 1 && { opacity: 0.45 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Ionicons name="play-skip-back" size={15} color={palette.secondary || palette.primary} />
                  <Text style={[measureStyles.stepControlBtnText, { color: palette.secondary || palette.primary }]}>Anterior</Text>
                </Pressable>

                {/* Botón Central: Reproducir / Pausar Avance Tipo GIF */}
                <Pressable
                  onPress={toggleGifPlayback}
                  style={({ pressed }) => [
                    measureStyles.gifPlayMainBtn,
                    { shadowColor: palette.primary },
                    pressed && s.btnPressed,
                  ]}
                >
                  <LinearGradient
                    colors={
                      isPlayingGif
                        ? [palette.secondary || palette.primary, palette.primary]
                        : [palette.primary, palette.secondary || palette.primary]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={measureStyles.gifPlayMainGradient}
                  >
                    <Ionicons
                      name={isPlayingGif ? 'pause' : 'play'}
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={measureStyles.gifPlayMainText}>
                      {isPlayingGif ? 'Pausar Video' : 'Ver Video'}
                    </Text>
                  </LinearGradient>
                </Pressable>

                {/* Botón Siguiente (Pasar una por una) */}
                <Pressable
                  onPress={stepNext}
                  disabled={projectedFrames.length <= 1}
                  style={({ pressed }) => [
                    measureStyles.stepControlBtn,
                    {
                      backgroundColor: 'transparent',
                      borderWidth: 1.2,
                      borderColor: palette.secondary || palette.primary,
                    },
                    projectedFrames.length <= 1 && { opacity: 0.45 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Text style={[measureStyles.stepControlBtnText, { color: palette.secondary || palette.primary }]}>Siguiente</Text>
                  <Ionicons name="play-skip-forward" size={15} color={palette.secondary || palette.primary} />
                </Pressable>
              </View>

              {/* Selector Dropdown de Velocidad del GIF (0.5x a 5x) + Tira de Fotogramas */}
              <View style={[measureStyles.projectorTimelineSection, { zIndex: 45 }]}>
                <View style={[measureStyles.timelineHeaderRow, { zIndex: 50 }]}>
                  <Text style={measureStyles.timelineHintText}>
                    SECUENCIA (PRIMERA → ÚLTIMA):
                  </Text>

                  {/* Botón Dropdown de Velocidad GIF (0.5x hasta 5x) */}
                  <View style={measureStyles.timeDropdownWrapper}>
                    <Pressable
                      onPress={() => setSpeedDropdownOpen((prev) => !prev)}
                      style={({ pressed }) => [
                        measureStyles.timeDropdownBtn,
                        { borderColor: getPaletteColorWithAlpha(palette.primary, 0.35) },
                        speedDropdownOpen && {
                          borderColor: palette.primary,
                          backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                        },
                        pressed && s.btnPressed,
                      ]}
                    >
                      <Ionicons name="speedometer-outline" size={13} color={palette.primary} />
                      <Text style={[measureStyles.timeDropdownBtnText, { color: palette.primary }]}>
                        Velocidad: {GIF_SPEEDS[gifSpeedIdx]?.label || '1x'}
                      </Text>
                      <Ionicons
                        name={speedDropdownOpen ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={palette.primary}
                      />
                    </Pressable>

                    {speedDropdownOpen && (
                      <View
                        style={[
                          measureStyles.timeDropdownMenu,
                          {
                            width: 155,
                            bottom: 38,
                            top: undefined,
                            borderColor: getPaletteColorWithAlpha(palette.primary, 0.35),
                          },
                        ]}
                      >
                        {GIF_SPEEDS.map((sp, idx) => {
                          const active = gifSpeedIdx === idx;
                          return (
                            <Pressable
                              key={sp.label}
                              onPress={() => {
                                setGifSpeedIdx(idx);
                                setSpeedDropdownOpen(false);
                              }}
                              style={({ pressed }) => [
                                measureStyles.timeDropdownOption,
                                active && {
                                  backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08),
                                },
                                pressed && { opacity: 0.75 },
                              ]}
                            >
                              <Text
                                style={[
                                  measureStyles.timeDropdownOptionText,
                                  active && { color: palette.primary, fontWeight: '800' },
                                ]}
                              >
                                {sp.desc}
                              </Text>
                              {active && (
                                <Ionicons name="checkmark-circle" size={15} color={palette.primary} />
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={measureStyles.framesStripScroll}
                >
                  {projectedFrames.map((item, idx) => {
                    const selected = idx === safeIndex;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setIsPlayingGif(false);
                          setCurrentIndex(idx);
                        }}
                        style={[
                          measureStyles.frameStripThumbCard,
                          selected && {
                            borderColor: palette.primary,
                            backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.1),
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: item.uri }}
                          style={measureStyles.frameStripThumbImg}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                        <View style={measureStyles.frameStripIndexBadge}>
                          <Text style={measureStyles.frameStripIndexText}>#{idx + 1}</Text>
                        </View>
                        <Text style={measureStyles.frameStripDateText} numberOfLines={1}>
                          {item.formattedDate.slice(0, 6)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          )}

          {/* POP-UP DE COMPARTIR VIDEO EN VISTA NORMAL (Sin Modal nativo para no interferir con Sharing.shareAsync) */}
          {shareModalOpen && !isFullscreen && (
            <Pressable
              style={[
                StyleSheet.absoluteFill,
                measureStyles.modalBackdropOverlay,
                { borderRadius: 22, zIndex: 160 },
              ]}
              onPress={() => setShareModalOpen(false)}
            >
              <Pressable
                style={[measureStyles.modalDialogCard, { width: '92%' }]}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={measureStyles.modalHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={[measureStyles.modalIconCircle, { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) }]}>
                      <Ionicons name="share-social" size={19} color={palette.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={measureStyles.modalTitle}>Compartir Video</Text>
                      <Text style={measureStyles.modalSubtitle}>
                        Exporta tu video MP4 con las métricas integradas
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => setShareModalOpen(false)}
                    style={measureStyles.modalCloseBtn}
                  >
                    <Ionicons name="close" size={18} color={C.sub} />
                  </Pressable>
                </View>

                <View style={measureStyles.gifExportActionsRow}>
                  <Pressable
                    onPress={handleSaveGifToDevice}
                    disabled={exportingAction !== null}
                    style={({ pressed }) => [
                      measureStyles.gifExportSaveBtn,
                      { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
                      exportingAction !== null && { opacity: 0.6 },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <Ionicons name="videocam-outline" size={16} color={palette.primary} />
                    <Text style={[measureStyles.gifExportSaveText, { color: palette.primary }]} numberOfLines={1}>
                      {exportingAction === 'save' ? 'Creando Video...' : 'Guardar Video'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleShareGifWhatsApp}
                    disabled={exportingAction !== null}
                    style={({ pressed }) => [
                      measureStyles.gifExportWhatsAppBtn,
                      exportingAction !== null && { opacity: 0.6 },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <LinearGradient
                      colors={['#10B981', '#059669']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={measureStyles.gifExportWhatsAppGradient}
                    >
                      <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                      <Text style={measureStyles.gifExportWhatsAppText} numberOfLines={1}>
                        {exportingAction === 'share' ? 'Preparando...' : 'Enviar por WhatsApp'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          )}
        </LinearGradient>
      </View>

      {/* MODAL DE PANTALLA COMPLETA DEL PROYECTOR GIF (CON OPCIONES ADAPTADAS Y STICKY OCULTO) */}
      <Modal
        visible={isFullscreen}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          setSpeedDropdownOpen(false);
          onSetFullscreen(false);
        }}
      >
        <View style={measureStyles.fullscreenRootContainer}>
          {/* Fila Superior Compacta: Selector Variant de Ángulo (izquierda) y Botón Salir solo icono (derecha) */}
          <View style={measureStyles.fullscreenCompactHeaderRow}>
            <View style={measureStyles.fullscreenAngleFilterRow}>
              {PROJECTOR_FILTER_OPTIONS.map((opt) => {
                const active = projectorFilter === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setProjectorFilter(opt.key)}
                    style={({ pressed }) => [
                      measureStyles.fullscreenAnglePill,
                      active && { backgroundColor: palette.primary },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={13}
                      color={active ? '#FFFFFF' : '#64748B'}
                    />
                    <Text
                      style={[
                        measureStyles.fullscreenAnglePillText,
                        active && { color: '#FFFFFF', fontWeight: '900' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                setSpeedDropdownOpen(false);
                onSetFullscreen(false);
              }}
              style={({ pressed }) => [
                measureStyles.fullscreenExitIconBtn,
                pressed && s.btnPressed,
              ]}
              hitSlop={8}
            >
              <Ionicons name="close" size={24} color="#0F172A" />
            </Pressable>
          </View>

          {/* Fila Compacta de Métricas + Dropdown de Velocidad en Pantalla Completa */}
          <View style={[measureStyles.fullscreenSubConfigRow, { zIndex: 70, marginBottom: 4 }]}>
            <Pressable
              onPress={() => {
                setSpeedDropdownOpen(false);
                setMetricsModalOpen(true);
              }}
              style={({ pressed }) => [
                measureStyles.fullscreenMetricBtn,
                { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
                pressed && s.btnPressed,
              ]}
            >
              <Ionicons name="options-outline" size={15} color={palette.primary} />
              <Text style={[measureStyles.fullscreenMetricBtnText, { color: palette.primary }]}>
                Métricas ({selectedMetricKeys.length})
              </Text>
            </Pressable>

            <View style={measureStyles.timeDropdownWrapper}>
              <Pressable
                onPress={() => setSpeedDropdownOpen((prev) => !prev)}
                style={({ pressed }) => [
                  measureStyles.fullscreenSpeedBtn,
                  { borderColor: getPaletteColorWithAlpha(palette.primary, 0.45) },
                  pressed && s.btnPressed,
                ]}
              >
                <Ionicons name="speedometer-outline" size={14} color={palette.primary} />
                <Text style={[measureStyles.fullscreenSpeedBtnText, { color: palette.primary }]}>
                  Velocidad: {GIF_SPEEDS[gifSpeedIdx]?.label || '1x'}
                </Text>
                <Ionicons
                  name={speedDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={palette.primary}
                />
              </Pressable>

              {speedDropdownOpen && (
                <View
                  style={[
                    measureStyles.timeDropdownMenu,
                    { width: 165, top: 40, right: 0 },
                  ]}
                >
                  {GIF_SPEEDS.map((sp, idx) => {
                    const active = gifSpeedIdx === idx;
                    return (
                      <Pressable
                        key={sp.label}
                        onPress={() => {
                          setGifSpeedIdx(idx);
                          setSpeedDropdownOpen(false);
                        }}
                        style={({ pressed }) => [
                          measureStyles.timeDropdownOption,
                          active && { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.08) },
                          pressed && { opacity: 0.75 },
                        ]}
                      >
                        <Text
                          style={[
                            measureStyles.timeDropdownOptionText,
                            active && { color: palette.primary, fontWeight: '800' },
                          ]}
                        >
                          {sp.desc}
                        </Text>
                        {active && (
                          <Ionicons name="checkmark-circle" size={15} color={palette.primary} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Escenario Central Expandido en Pantalla Completa */}
          <View style={measureStyles.fullscreenStageArea}>
            {projectedFrames.length === 0 ? (
              <View style={{ alignItems: 'center', padding: 24 }}>
                <Ionicons name="images-outline" size={40} color={palette.primary} />
                <Text style={[measureStyles.fullscreenTopTitle, { marginTop: 10 }]}>
                  No hay fotos en este ángulo
                </Text>
              </View>
            ) : (
              renderGifViewport(true)
            )}
          </View>

          {/* Controles Inferiores Adaptados a Pantalla Completa */}
          {projectedFrames.length > 0 && (
            <View style={measureStyles.fullscreenBottomControls}>
              <View style={measureStyles.projectorControlsBar}>
                <Pressable
                  onPress={stepPrev}
                  disabled={projectedFrames.length <= 1}
                  style={({ pressed }) => [
                    measureStyles.fullscreenStepBtn,
                    {
                      backgroundColor: 'transparent',
                      borderWidth: 1.2,
                      borderColor: palette.secondary || palette.primary,
                    },
                    projectedFrames.length <= 1 && { opacity: 0.45 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Ionicons name="play-skip-back" size={15} color={palette.secondary || palette.primary} />
                  <Text style={[measureStyles.fullscreenStepBtnText, { color: palette.secondary || palette.primary }]}>Anterior</Text>
                </Pressable>

                <Pressable
                  onPress={toggleGifPlayback}
                  style={({ pressed }) => [
                    measureStyles.gifPlayMainBtn,
                    { shadowColor: palette.primary },
                    pressed && s.btnPressed,
                  ]}
                >
                  <LinearGradient
                    colors={
                      isPlayingGif
                        ? [palette.secondary || palette.primary, palette.primary]
                        : [palette.primary, palette.secondary || palette.primary]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={measureStyles.gifPlayMainGradient}
                  >
                    <Ionicons
                      name={isPlayingGif ? 'pause' : 'play'}
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={measureStyles.gifPlayMainText}>
                      {isPlayingGif ? 'Pausar Video' : 'Ver Video'}
                    </Text>
                  </LinearGradient>
                </Pressable>

                <Pressable
                  onPress={stepNext}
                  disabled={projectedFrames.length <= 1}
                  style={({ pressed }) => [
                    measureStyles.fullscreenStepBtn,
                    {
                      backgroundColor: 'transparent',
                      borderWidth: 1.2,
                      borderColor: palette.secondary || palette.primary,
                    },
                    projectedFrames.length <= 1 && { opacity: 0.45 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Text style={[measureStyles.fullscreenStepBtnText, { color: palette.secondary || palette.primary }]}>Siguiente</Text>
                  <Ionicons name="play-skip-forward" size={15} color={palette.secondary || palette.primary} />
                </Pressable>
              </View>

              <View style={[measureStyles.gifExportActionsRow, { marginTop: 8 }]}>
                <Pressable
                  onPress={handleSaveGifToDevice}
                  disabled={exportingAction !== null}
                  style={({ pressed }) => [
                    measureStyles.fullscreenExportSaveBtn,
                    exportingAction !== null && { opacity: 0.6 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <Ionicons name="videocam-outline" size={16} color="#E9D5FF" />
                  <Text style={measureStyles.fullscreenExportSaveText} numberOfLines={1}>
                    {exportingAction === 'save' ? 'Creando Video...' : 'Guardar Video'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleShareGifWhatsApp}
                  disabled={exportingAction !== null}
                  style={({ pressed }) => [
                    measureStyles.gifExportWhatsAppBtn,
                    exportingAction !== null && { opacity: 0.6 },
                    pressed && s.btnPressed,
                  ]}
                >
                  <LinearGradient
                    colors={['#10B981', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={measureStyles.gifExportWhatsAppGradient}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                    <Text style={measureStyles.gifExportWhatsAppText} numberOfLines={1}>
                      {exportingAction === 'share' ? 'Preparando...' : 'Enviar por WhatsApp'}
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </View>
          )}

          {/* Si el usuario abre Configurar Métricas estando en Pantalla Completa, se muestra aquí mismo */}
          {metricsModalOpen && (
            <View style={[StyleSheet.absoluteFill, { zIndex: 200 }]}>
              {renderMetricsConfigCard()}
            </View>
          )}
        </View>
      </Modal>

      {/* MODAL DE CONFIGURAR MÉTRICAS (CUANDO NO ESTÁ EN PANTALLA COMPLETA) */}
      <Modal
        visible={metricsModalOpen && !isFullscreen}
        transparent
        animationType="fade"
        onRequestClose={() => setMetricsModalOpen(false)}
      >
        {renderMetricsConfigCard()}
      </Modal>

      {/* MODAL PARA TOMAR FOTO CON CÁMARA O ELEGIR DE GALERÍA */}
      <Modal
        visible={activeAngleModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveAngleModal(null)}
      >
        <Pressable
          style={measureStyles.modalBackdropOverlay}
          onPress={() => setActiveAngleModal(null)}
        >
          <Pressable
            style={measureStyles.modalDialogCard}
            onPress={(e) => e.stopPropagation()}
          >
            {selectedModalAngleInfo && (
              <>
                <View style={measureStyles.modalHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={[measureStyles.modalIconCircle, { backgroundColor: getPaletteColorWithAlpha(palette.primary, 0.12) }]}>
                      <Ionicons
                        name={selectedModalAngleInfo.icon}
                        size={20}
                        color={palette.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={measureStyles.modalTitle}>
                        Foto de {selectedModalAngleInfo.label}
                      </Text>
                      <Text style={measureStyles.modalSubtitle}>
                        {date.toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => setActiveAngleModal(null)}
                    style={measureStyles.modalCloseBtn}
                    hitSlop={10}
                  >
                    <Ionicons name="close" size={22} color={C.sub} />
                  </Pressable>
                </View>

                <Text style={measureStyles.selectModelDescription}>
                  Elige cómo deseas registrar tu fotografía de{' '}
                  {selectedModalAngleInfo.label.toLowerCase()} para esta fecha:
                </Text>

                <View style={{ gap: 10, marginTop: 14 }}>
                  {/* Opción 1: Abrir Cámara */}
                  <Pressable
                    onPress={() => handleTakePhotoWithCamera(selectedModalAngleInfo.key)}
                    style={({ pressed }) => [
                      measureStyles.photoSourceOptionBtn,
                      { borderColor: getPaletteColorWithAlpha(palette.primary, 0.35) },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <LinearGradient
                      colors={[palette.primary, palette.secondary || palette.primary]}
                      style={measureStyles.photoSourceIconBadge}
                    >
                      <Ionicons name="camera" size={20} color="#FFFFFF" />
                    </LinearGradient>
                    <View style={{ flex: 1 }}>
                      <Text style={measureStyles.photoSourceOptionTitle}>
                        Tomar foto con la Cámara
                      </Text>
                      <Text style={measureStyles.photoSourceOptionSub}>
                        Abre la cámara de tu dispositivo ahora mismo
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={palette.primary} />
                  </Pressable>

                  {/* Opción 2: Elegir de la Galería */}
                  <Pressable
                    onPress={() => handlePickFromGallery(selectedModalAngleInfo.key)}
                    style={({ pressed }) => [
                      measureStyles.photoSourceOptionBtn,
                      { borderColor: getPaletteColorWithAlpha(palette.primary, 0.35) },
                      pressed && s.btnPressed,
                    ]}
                  >
                    <LinearGradient
                      colors={[palette.secondary || palette.primary, palette.primary]}
                      style={measureStyles.photoSourceIconBadge}
                    >
                      <Ionicons name="images" size={20} color="#FFFFFF" />
                    </LinearGradient>
                    <View style={{ flex: 1 }}>
                      <Text style={measureStyles.photoSourceOptionTitle}>
                        Seleccionar de la Galería
                      </Text>
                      <Text style={measureStyles.photoSourceOptionSub}>
                        Elige una foto guardada en tu teléfono
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={palette.primary} />
                  </Pressable>

                  {/* Opción 3: Eliminar foto actual si ya existe en este día */}
                  {selectedModalExistingPhoto && (
                    <Pressable
                      onPress={() => {
                        onDeletePhoto(selectedModalExistingPhoto.id);
                        setActiveAngleModal(null);
                      }}
                      style={({ pressed }) => [
                        measureStyles.photoDeleteOptionBtn,
                        pressed && s.btnPressed,
                      ]}
                    >
                      <Ionicons name="trash-outline" size={17} color={C.danger} />
                      <Text style={measureStyles.photoDeleteOptionText}>
                        Eliminar foto actual de {selectedModalAngleInfo.label.toLowerCase()}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal de Alerta Estilizado CustomAlertModal */}
      <CustomAlertModal
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        icon={alertConfig.icon}
        buttons={alertConfig.buttons}
        onClose={hideAlert}
        palette={palette}
      />
    </View>
  );
}

/* ==========================================================
   ESTILOS DE LA PANTALLA MEDIDAS
========================================================== */
const measureStyles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: C.bg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 110,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cyberTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  cyberTagText: {
    color: C.pastelPurple,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  screenTitle: {
    color: C.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  headerBadgeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  headerBadgeMiniText: {
    color: C.pastelPurple,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  // Tarjeta de Gráfica de Crecimiento
  growthChartCard: {
    borderRadius: 22,
    marginBottom: 16,
    borderWidth: 0,
    borderColor: 'transparent',
    overflow: 'hidden',
    backgroundColor: C.bgCard,
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  growthChartGradient: {
    padding: 16,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  chartTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  chartTagText: {
    color: '#8B5CF6',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  chartTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: '800',
  },
  timeDropdownWrapper: {
    position: 'relative',
    zIndex: 50,
  },
  timeDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 2,
  },
  timeDropdownBtnActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#FAF5FF',
  },
  timeDropdownBtnText: {
    color: '#8B5CF6',
    fontSize: 11.5,
    fontWeight: '800',
  },
  timeDropdownMenu: {
    position: 'absolute',
    top: 38,
    right: 0,
    width: 175,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    zIndex: 100,
  },
  timeDropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.5)',
  },
  timeDropdownOptionActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.08)',
  },
  timeDropdownOptionText: {
    color: C.text,
    fontSize: 12,
    fontWeight: '600',
  },
  timeDropdownOptionTextActive: {
    color: '#8B5CF6',
    fontWeight: '800',
  },
  selectorSectionHint: {
    color: C.subMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  muscleSelectorScroll: {
    gap: 7,
    paddingVertical: 2,
  },
  musclePillBtn: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  musclePillBtnActive: {
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  musclePillGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  musclePillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.9)',
  },
  musclePillTextActive: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  musclePillTextInactive: {
    color: C.sub,
    fontSize: 11,
    fontWeight: '700',
  },
  chartSummaryBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 250, 252, 0.85)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.7)',
  },
  bannerPartName: {
    color: C.sub,
    fontSize: 11,
    fontWeight: '700',
  },
  bannerCurrentValue: {
    color: C.text,
    fontSize: 20,
    fontWeight: '900',
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  deltaBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  minMaxStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniStatBlock: {
    alignItems: 'center',
  },
  miniStatLabel: {
    color: C.subMuted,
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  miniStatValue: {
    color: C.text,
    fontSize: 12,
    fontWeight: '800',
  },
  miniStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(203, 213, 225, 0.7)',
  },
  svgChartWrapper: {
    marginTop: 6,
    minHeight: 155,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartPointValueBubble: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  chartPointValueText: {
    color: '#8B5CF6',
    fontSize: 9.5,
    fontWeight: '800',
  },
  chartDatesRow: {
    position: 'absolute',
    bottom: 2,
    left: 0,
    right: 0,
    height: 16,
  },
  chartDateText: {
    color: C.subMuted,
    fontSize: 9,
    fontWeight: '700',
  },
  chartEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  emptyStateIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyStateTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyStateSubtitle: {
    color: C.sub,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 12,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  emptyAddBtnText: {
    color: '#8B5CF6',
    fontSize: 11,
    fontWeight: '800',
  },
  chartSinglePointState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  singlePointHero: {
    marginBottom: 8,
  },
  singlePointCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  singlePointHeroVal: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  singlePointHeroUnit: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: -2,
  },
  singlePointDate: {
    color: C.text,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  singlePointHint: {
    color: C.subMuted,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },

  // Contenedor Sticky de Pestañas
  stickyTabsContainer: {
    backgroundColor: 'transparent',
    paddingTop: 2,
    paddingBottom: 4,
    zIndex: 25,
  },

  // Tarjeta de Croquis
  croquisGlassCard: {
    borderRadius: 22,
    marginBottom: 16,
    borderWidth: 0,
    borderColor: 'transparent',
    overflow: 'hidden',
    backgroundColor: C.bgCard,
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  croquisCardGradient: {
    padding: 16,
  },
  cardOrb1: {
    position: 'absolute',
    top: -20,
    left: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(167, 139, 250, 0.18)',
  },
  cardOrb2: {
    position: 'absolute',
    bottom: -30,
    right: -20,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(244, 114, 182, 0.16)',
  },
  croquisHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  // Botón Selector de Modelo de Croquis
  croquisSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.4)',
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  modelIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  croquisSelectorTitle: {
    color: C.text,
    fontSize: 12,
    fontWeight: '900',
  },
  croquisSelectorHint: {
    color: C.pastelPurple,
    fontSize: 9.5,
    fontWeight: '700',
  },
  croquisSubTitle: {
    color: C.sub,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 3,
  },
  measureProgressBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  measureProgressText: {
    color: C.pastelPurple,
    fontSize: 14,
    fontWeight: '900',
  },
  measureProgressSub: {
    color: C.subMuted,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  // Selector Vista Frontal / Posterior
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(238, 242, 255, 0.9)',
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  viewToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    gap: 6,
  },
  viewToggleBtnActive: {
    backgroundColor: C.pastelPurple,
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 2,
  },
  viewToggleText: {
    color: C.sub,
    fontSize: 12,
    fontWeight: '700',
  },
  viewToggleTextActive: {
    color: '#FFFFFF',
  },

  // Contenedor SVG y Croquis Anatómico Cyber-HUD (Proporción 516:1024)
  bodySvgCanvasWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  svgStageBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#4E5E6E',
    borderWidth: 1.5,
    borderColor: 'rgba(196, 181, 253, 0.6)',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  croquisIllustrationImage: {
    borderRadius: 20,
  },

  // Burbujas de medida estilo HUD Sci-Fi sobre el lienzo
  floatingBubbleContainer: {
    position: 'absolute',
    zIndex: 10,
  },
  floatingBubbleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 52,
  },
  floatingBubbleBadgeActive: {
    backgroundColor: 'rgba(30, 18, 56, 0.88)',
    borderWidth: 1.5,
    borderColor: '#E879F9',
    shadowColor: '#E879F9',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  floatingBubbleBadgeEmpty: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(216, 180, 254, 0.58)',
  },
  floatingBubbleLabel: {
    color: 'rgba(226, 232, 240, 0.92)',
    fontSize: 8.5,
    fontWeight: '700',
  },
  floatingBubbleLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  floatingBubbleValue: {
    color: '#F0ABFC',
    fontSize: 10.5,
    fontWeight: '900',
  },
  floatingBubbleValueActive: {
    color: '#F5D0FE',
    fontSize: 11,
    fontWeight: '900',
  },

  // Widget de Peso integrado en la esquina inferior izquierda del croquis HUD
  integratedWeightWidget: {
    position: 'absolute',
    bottom: 9,
    left: 9,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: 'rgba(16, 185, 129, 0.7)',
    shadowColor: '#10B981',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 4,
    zIndex: 15,
  },
  integratedWeightIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  integratedWeightTag: {
    color: '#34D399',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  integratedWeightValue: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },

  // Leyenda
  croquisLegendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.6)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    color: C.sub,
    fontSize: 10,
    fontWeight: '600',
  },

  // Grid de Medidas Resumen
  gridContainer: {
    marginTop: 4,
  },
  gridHeaderRow: {
    marginBottom: 10,
  },
  gridHeaderTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  gridHeaderTagText: {
    color: C.pastelPurple,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  gridHeaderTitle: {
    color: C.text,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  sectionBlock: {
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sectionTitle: {
    color: C.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemCard: {
    width: '48.6%',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.borderLight,
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  itemCardActive: {
    borderColor: 'rgba(139, 92, 246, 0.4)',
    backgroundColor: '#FAF5FF',
  },
  itemCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemCardLabel: {
    color: C.sub,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  itemCardBottom: {
    marginTop: 2,
  },
  itemCardValNum: {
    color: C.text,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  itemCardValUnit: {
    color: C.pastelPurple,
    fontSize: 11,
    fontWeight: '800',
  },
  itemCardEmpty: {
    color: C.pastelPurple,
    fontSize: 12,
    fontWeight: '700',
  },

  // Modal Backdrop y Diálogo Centrado (Anti-Overflow & Anti-Keyboard Overlay)
  modalBackdropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalKeyboardContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScrollWrapper: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    width: '100%',
  },
  modalDialogCard: {
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: '900',
  },
  modalSubtitle: {
    color: C.sub,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  modalCloseBtn: {
    padding: 6,
  },
  numberInputBigContainer: {
    backgroundColor: '#F8FAFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  numberInputHint: {
    color: C.sub,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  hideKeyboardHint: {
    color: C.pastelPurple,
    fontSize: 10,
    fontWeight: '700',
  },
  numberInputBig: {
    color: C.text,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 100,
    paddingVertical: 2,
  },
  numberUnitBig: {
    color: C.pastelPurple,
    fontSize: 22,
    fontWeight: '900',
    marginLeft: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    width: '100%',
  },
  stepperBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 2,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  stepperBtnText: {
    color: C.pastelPurple,
    fontSize: 11,
    fontWeight: '800',
  },
  modalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Modal Selector de Modelo
  selectModelCard: {
    width: '90%',
    maxWidth: 360,
    maxHeight: '88%',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 8,
  },
  selectModelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  selectModelTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: '900',
  },
  selectModelDescription: {
    color: C.sub,
    fontSize: 12,
    lineHeight: 17,
  },
  modelOptionBtn: {
    position: 'relative',
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.borderLight,
  },
  modelOptionBtnActive: {
    borderColor: C.pastelPurple,
    backgroundColor: '#FAF5FF',
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  modelOptionIconGradient: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelOptionPreviewWrap: {
    width: 48,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    position: 'relative',
  },
  modelOptionPreviewImage: {
    width: 48,
    height: 96,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  modelOptionTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: '900',
  },
  modelOptionSubtitle: {
    color: C.sub,
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 2,
  },
  activeModelTag: {
    position: 'absolute',
    top: -8,
    right: 12,
    backgroundColor: C.pastelPurple,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
  },
  activeModelTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },

  // Fotos de Progreso: 3 botones uno al lado del otro + Proyector Tipo GIF
  photosThreeRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  photoAngleBtnCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: C.pastelPurple,
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  photoAngleBtnCardActive: {
    backgroundColor: '#FAF5FF',
  },
  photoAngleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginBottom: 7,
  },
  photoAngleIconDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAngleTitle: {
    color: C.text,
    fontSize: 12.5,
    fontWeight: '900',
  },
  photoAngleEmptySlot: {
    height: 118,
    borderRadius: 12,
    borderWidth: 1.4,
    borderStyle: 'dashed',
    borderColor: 'rgba(167, 139, 250, 0.45)',
    backgroundColor: 'rgba(245, 247, 255, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 4,
  },
  photoAngleCameraOrb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  photoAngleActionText: {
    color: C.pastelPurple,
    fontSize: 12,
    fontWeight: '900',
  },
  photoAngleSubHint: {
    color: C.subMuted,
    fontSize: 9,
    fontWeight: '700',
  },
  photoThumbPreviewBox: {
    height: 118,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  photoThumbImage: {
    width: '100%',
    height: '100%',
  },
  photoThumbSavedBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  photoThumbSavedText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  photoThumbEditCorner: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 92, 246, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Proyector de Avance Físico (Modo GIF y Paso a Paso)
  projectorHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  framesCounterBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  framesCounterValue: {
    color: '#8B5CF6',
    fontSize: 15,
    fontWeight: '900',
  },
  framesCounterLabel: {
    color: C.subMuted,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  projectorFilterBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(148, 163, 184, 0.08)',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.15)',
    gap: 4,
  },
  projectorFilterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    gap: 4,
  },
  projectorFilterPillActive: {
    backgroundColor: '#8B5CF6',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 2,
  },
  projectorFilterText: {
    color: C.sub,
    fontSize: 11.5,
    fontWeight: '700',
  },
  projectorFilterTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  projectorEmptyStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(248, 250, 252, 0.75)',
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(167, 139, 250, 0.4)',
  },
  projectorStageContainer: {
    gap: 12,
  },
  projectorViewport: {
    width: '100%',
    height: 370,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1E293B',
    position: 'relative',
    borderWidth: 1.5,
    borderColor: 'rgba(167, 139, 250, 0.5)',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  projectorMainImage: {
    width: '100%',
    height: '100%',
  },
  videoTopVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 64,
  },
  projectorTopLeftBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(240, 171, 252, 0.32)',
  },
  videoDateGlowDot: {
    width: 6,
    height: 8,
    borderRadius: 3,
    backgroundColor: '#E879F9',
  },
  projectorDateText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  projectorWeightSub: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
  },
  projectorTopRightRow: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  projectorTopRightBadge: {
    alignItems: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.45)',
  },
  fullscreenCornerToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  edgeDelayTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  edgeDelayTagText: {
    color: '#34D399',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  projectorViewportFullscreen: {
    flex: 1,
    height: undefined,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  gifMetricsHudGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 7,
    marginBottom: 9,
  },
  gifMetricHudPill: {
    width: '48.6%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    paddingHorizontal: 9,
    paddingVertical: 5.5,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  gifMetricAccentBar: {
    width: 2.5,
    height: 18,
    borderRadius: 1.5,
  },
  gifMetricHudDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  gifMetricHudLabel: {
    color: '#94A3B8',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  gifMetricHudValue: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tapFullscreenHintText: {
    color: 'rgba(196, 181, 253, 0.9)',
    fontSize: 9,
    fontWeight: '800',
  },
  gifQuickConfigRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  gifMetricsConfigBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
  },
  gifMetricsConfigBtnText: {
    color: '#8B5CF6',
    fontSize: 11.5,
    fontWeight: '800',
  },
  gifFullscreenOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FDF2F8',
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.4)',
  },
  gifFullscreenOpenBtnText: {
    color: '#EC4899',
    fontSize: 11.5,
    fontWeight: '800',
  },
  metricsConfigChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  metricConfigChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  metricConfigChipActive: {
    backgroundColor: '#FAF5FF',
    borderColor: '#8B5CF6',
  },
  metricConfigChipText: {
    color: C.sub,
    fontSize: 11.5,
    fontWeight: '700',
  },
  metricConfigChipTextActive: {
    color: '#8B5CF6',
    fontWeight: '800',
  },
  fullscreenRootContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'ios' ? 50 : 38,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    paddingHorizontal: 14,
  },
  fullscreenCompactHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  fullscreenExitIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  fullscreenTopTag: {
    color: '#8B5CF6',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  fullscreenTopTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
  },
  fullscreenClosePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(236, 72, 153, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EC4899',
  },
  fullscreenClosePillText: {
    color: '#EC4899',
    fontSize: 12,
    fontWeight: '800',
  },
  fullscreenConfigSection: {
    gap: 8,
    marginBottom: 10,
  },
  fullscreenAngleFilterRow: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fullscreenAnglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 9,
    gap: 4,
  },
  fullscreenAnglePillActive: {
    backgroundColor: '#8B5CF6',
  },
  fullscreenAnglePillText: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  fullscreenSubConfigRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fullscreenMetricBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fullscreenMetricBtnText: {
    color: '#8B5CF6',
    fontSize: 12,
    fontWeight: '800',
  },
  fullscreenSpeedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fullscreenSpeedBtnText: {
    color: '#6366F1',
    fontSize: 12,
    fontWeight: '800',
  },
  fullscreenStageArea: {
    flex: 1,
    justifyContent: 'center',
    marginVertical: 4,
  },
  fullscreenBottomControls: {
    paddingTop: 8,
  },
  fullscreenStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    minWidth: 92,
  },
  fullscreenStepBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '800',
  },
  fullscreenExportSaveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: '#E2E8F0',
  },
  fullscreenExportSaveText: {
    color: '#6366F1',
    fontSize: 12,
    fontWeight: '800',
  },
  projectorAngleTagText: {
    color: '#F0ABFC',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  projectorFrameCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    marginTop: 1,
  },
  stageSideNavBtn: {
    position: 'absolute',
    top: '44%',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectorBottomHudBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 34,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  projectorOrderLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  projectorOrderEdgeText: {
    color: 'rgba(226, 232, 240, 0.9)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  gifLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(236, 72, 153, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F472B6',
  },
  gifLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F472B6',
  },
  gifLiveText: {
    color: '#FBCFE8',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  projectorProgressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.35)',
    overflow: 'hidden',
  },
  projectorProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#E879F9',
  },
  projectorControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.borderLight,
    minWidth: 92,
  },
  stepControlBtnText: {
    color: C.text,
    fontSize: 12,
    fontWeight: '800',
  },
  gifPlayMainBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 3,
  },
  gifPlayMainGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  gifPlayMainText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  gifExportActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  gifExportSaveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: 'rgba(139, 92, 246, 0.45)',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  gifExportSaveText: {
    color: '#8B5CF6',
    fontSize: 12,
    fontWeight: '800',
  },
  gifExportWhatsAppBtn: {
    flex: 1.25,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  gifExportWhatsAppGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  gifExportWhatsAppText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  projectorTimelineSection: {
    marginTop: 2,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.65)',
  },
  timelineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timelineHintText: {
    color: C.subMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  gifSpeedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gifSpeedLabel: {
    color: C.sub,
    fontSize: 10,
    fontWeight: '700',
    marginRight: 2,
  },
  gifSpeedChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  gifSpeedChipActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  gifSpeedChipText: {
    color: C.sub,
    fontSize: 10,
    fontWeight: '800',
  },
  gifSpeedChipTextActive: {
    color: '#FFFFFF',
  },
  framesStripScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  frameStripThumbCard: {
    width: 62,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1.5,
    borderColor: C.borderLight,
    alignItems: 'center',
  },
  frameStripThumbCardActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#FAF5FF',
  },
  frameStripThumbImg: {
    width: '100%',
    height: 64,
    borderRadius: 7,
    backgroundColor: '#1E293B',
  },
  frameStripIndexBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 4.5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  frameStripIndexText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  frameStripDateText: {
    color: C.sub,
    fontSize: 8.5,
    fontWeight: '800',
    marginTop: 3,
  },

  // Modal de Cámara / Galería
  photoSourceOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFF',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  photoSourceIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSourceOptionTitle: {
    color: C.text,
    fontSize: 13.5,
    fontWeight: '900',
  },
  photoSourceOptionSub: {
    color: C.sub,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  photoDeleteOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.danger,
    marginTop: 2,
  },
  photoDeleteOptionText: {
    color: C.danger,
    fontSize: 12.5,
    fontWeight: '800',
  },
});

registerThemeSheet(measureStyles);

