import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SvgProps } from 'react-native-svg';
import { Icon } from '../../components/icons/Icon';
import { useAuthStore } from '../../store/auth-store';
import { useThemeStore } from '../../store/theme-store';
import { getTranslations } from '../../lib/translations';
import { getTokens } from '../../lib/design';
import { WaveBackground } from '../../components/auth/WaveBackground';
import { AuthCtaButton } from '../../components/auth/AuthCtaButton';
import { promptNotificationPermissionInOnboarding } from '../../lib/pill-local-notifications';
import * as Location from 'expo-location';
import MedicalResearch from '../../assets/undraw_medical-research_pze7.svg';
import Medicine from '../../assets/undraw_medicine_hqqg.svg';
import Newsfeed from '../../assets/undraw_newsfeed_8ms9.svg';

type Step =
  | {
      kind: 'permission';
      icon: 'notifications' | 'location';
      title: string;
      subtitle: string;
    }
  | {
      kind: 'slide';
      Illustration: React.FC<SvgProps>;
      title: string;
      subtitle: string;
    };

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const language = useAuthStore((s) => s.language) ?? 'uz';
  const theme = useThemeStore((s) => s.theme);
  const setOnboardingSeen = useAuthStore((s) => s.setOnboardingSeen);
  const t = getTranslations(language);
  const tokens = getTokens(theme);
  const brandBlue = tokens.brand.iris;

  const [index, setIndex] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  const artWidth = Math.min(width - 64, 320);
  const artHeight = artWidth * 0.72;

  const steps = useMemo<Step[]>(
    () => [
      {
        kind: 'permission',
        icon: 'notifications',
        title: t.onboardingNotifTitle,
        subtitle: t.onboardingNotifSubtitle,
      },
      {
        kind: 'permission',
        icon: 'location',
        title: language === 'uz' ? 'Yaqin aptekalarni ko‘rsatamiz' : 'Покажем аптеки рядом',
        subtitle:
          language === 'uz'
            ? 'Joylashuvga ruxsat bersangiz, yaqin 10 ta aptekani topib beramiz.'
            : 'Разрешите доступ к геолокации, и мы покажем 10 ближайших аптек.',
      },
      {
        kind: 'slide',
        Illustration: MedicalResearch,
        title: t.onboardingStep1Title,
        subtitle: t.onboardingStep1Subtitle,
      },
      {
        kind: 'slide',
        Illustration: Medicine,
        title: t.onboardingStep2Title,
        subtitle: t.onboardingStep2Subtitle,
      },
      {
        kind: 'slide',
        Illustration: Newsfeed,
        title: t.onboardingStep3Title,
        subtitle: t.onboardingStep3Subtitle,
      },
    ],
    [language, t]
  );

  const totalSteps = steps.length;
  const step = steps[index];
  const isLast = index >= totalSteps - 1;
  const isSlide = step.kind === 'slide';

  const finishOnboarding = useCallback(async () => {
    await setOnboardingSeen();
    router.replace('/(auth)/agreements');
  }, [setOnboardingSeen, router]);

  const goNext = useCallback(() => {
    if (isLast) {
      void finishOnboarding();
      return;
    }
    setIndex((i) => i + 1);
  }, [isLast, finishOnboarding]);

  const onAllowNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      await promptNotificationPermissionInOnboarding();
    } finally {
      setNotifLoading(false);
    }
    setIndex(1);
  }, []);

  const onAllowLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      await Location.requestForegroundPermissionsAsync();
    } finally {
      setLocationLoading(false);
    }
    setIndex(2);
  }, []);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: '#FFFFFF' }]} edges={['top', 'bottom']}>
      <WaveBackground />

      {!isSlide ? (
        <View style={styles.headerRow}>
          <View style={{ width: 64 }} />
          <View style={styles.dots}>
            {steps.map((_, i) => (
              <View
                key={i}
                style={[styles.dotBase, i === index ? styles.dotActive : styles.dotInactive]}
              />
            ))}
          </View>
          <TouchableOpacity
            onPress={() => void finishOnboarding()}
            hitSlop={12}
            style={{ minWidth: 64, alignItems: 'flex-end' }}
          >
            <Text style={styles.skipTop}>{t.onboardingSkip}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ height: 12 }} />
      )}

      <View style={styles.content}>
        {step.kind === 'slide' ? (
          <View style={styles.artWrap}>
            <step.Illustration width={artWidth} height={artHeight} />
          </View>
        ) : (
          <View style={[styles.iconWrap, { backgroundColor: '#EFF6FF' }]}>
            <Icon name={step.icon} size={48} color={brandBlue} />
          </View>
        )}

        {isSlide ? (
          <View style={[styles.dots, { marginBottom: 20 }]}>
            {steps.map((_, i) => (
              <View
                key={i}
                style={[styles.dotBase, i === index ? styles.dotActive : styles.dotInactive]}
              />
            ))}
          </View>
        ) : null}

        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.subtitle}>{step.subtitle}</Text>
      </View>

      <View style={styles.footer}>
        {index === 0 ? (
          <View style={{ gap: 12 }}>
            <AuthCtaButton
              title={t.onboardingAllowNotifications}
              rightIcon="notifications"
              loading={notifLoading}
              disabled={notifLoading}
              onPress={() => void onAllowNotifications()}
            />
            <TouchableOpacity onPress={() => setIndex(1)} disabled={notifLoading} style={styles.laterBtn}>
              <Text style={styles.laterText}>{t.onboardingNotificationsLater}</Text>
            </TouchableOpacity>
          </View>
        ) : index === 1 ? (
          <View style={{ gap: 12 }}>
            <AuthCtaButton
              title={language === 'uz' ? 'Joylashuvni yoqish' : 'Включить геолокацию'}
              rightIcon="location"
              loading={locationLoading}
              disabled={locationLoading}
              onPress={() => void onAllowLocation()}
            />
            <TouchableOpacity onPress={() => setIndex(2)} disabled={locationLoading} style={styles.laterBtn}>
              <Text style={styles.laterText}>{language === 'uz' ? 'Keyinroq' : 'Позже'}</Text>
            </TouchableOpacity>
          </View>
        ) : isLast ? (
          <AuthCtaButton
            title={language === 'uz' ? 'Boshlash' : 'Начать'}
            rightIcon="checkmark"
            onPress={goNext}
          />
        ) : (
          <View style={styles.rowFooter}>
            <TouchableOpacity onPress={() => void finishOnboarding()} hitSlop={8}>
              <Text style={styles.skipLabel}>{t.onboardingSkip}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={goNext} style={styles.nextPill} activeOpacity={0.88}>
              <Text style={styles.nextPillText}>{t.onboardingNext}</Text>
              <Icon name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dotBase: { width: 10, height: 10, borderRadius: 5 },
  dotActive: { backgroundColor: '#0F172A' },
  dotInactive: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#CBD5E1',
  },
  skipTop: { color: '#94A3B8', fontWeight: '600', fontSize: 14 },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artWrap: {
    marginBottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 8,
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 8,
    color: '#64748B',
  },
  footer: { paddingHorizontal: 24, paddingBottom: 16 },
  laterBtn: { height: 48, alignItems: 'center', justifyContent: 'center' },
  laterText: { color: '#64748B', fontWeight: '600', fontSize: 16 },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipLabel: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#2563EB',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  nextPillText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
