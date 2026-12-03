import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Icon } from '../../components/icons/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getClinicDetail,
  getReviews,
  getApiErrorMessage,
  openConversationWithDoctor,
  type ClinicDoctorPublic,
  type ReviewItem,
} from '../../lib/api';
import { useAuthStore } from '../../store/auth-store';
import { useThemeStore } from '../../store/theme-store';
import { getTranslations } from '../../lib/translations';
import { getTokens } from '../../lib/design';
import { Button, Card, SkeletonBlock, IconButton, FeatureNotice } from '../../components/ui';
import { isFeatureOn, isHomeVisitOn } from '../../lib/clinic-features';
import ReviewBottomSheet from '../components/ReviewBottomSheet';
import ReviewerHeader from '../components/ReviewerHeader';
import WorkingHoursList from '../components/WorkingHoursList';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=600&q=80';

export default function DoctorDetailScreen() {
  const { id: doctorId, clinicId } = useLocalSearchParams<{ id: string; clinicId?: string }>();
  const router = useRouter();
  const language = useAuthStore((s) => s.language) ?? 'uz';
  const theme = useThemeStore((s) => s.theme);
  const t = getTranslations(language);
  const tokens = getTokens(theme);
  const insets = useSafeAreaInsets();
  const [doctor, setDoctor] = useState<ClinicDoctorPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewSheetVisible, setReviewSheetVisible] = useState(false);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [reviewsSkip, setReviewsSkip] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsLoadMore, setReviewsLoadMore] = useState(false);
  const [doctorRating, setDoctorRating] = useState<{ avg: number; count: number } | null>(null);
  const [chatOpening, setChatOpening] = useState(false);
  const [reviewsOn, setReviewsOn] = useState(true);
  const [bookingOn, setBookingOn] = useState(true);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!doctorId || !clinicId) {
      setError('Missing params');
      setLoading(false);
      return;
    }
    setLoading(true);
    getClinicDetail(clinicId)
      .then((clinic) => {
        setReviewsOn(isFeatureOn(clinic.settings?.reviewsEnabled));
        setBookingOn(isFeatureOn(clinic.settings?.bookingEnabled));
        const found = clinic.doctors?.find((d) => d._id === doctorId);
        setDoctor(found ?? null);
        if (!found) setError('Doctor not found');
      })
      .catch(() => setError('Not found'))
      .finally(() => setLoading(false));
  }, [doctorId, clinicId]);

  const loadReviews = (skip: number, limit: number, append: boolean) => {
    if (!clinicId || !doctorId) return;
    if (append) setReviewsLoadMore(true);
    else setReviewsLoading(true);
    getReviews({ clinicId, doctorId, skip, limit })
      .then((res) => {
        if (res.reviewsEnabled === false) setReviewsOn(false);
        setDoctorRating(res.rating);
        setReviewsTotal(res.total);
        if (append) setReviews((prev) => [...prev, ...res.reviews]);
        else setReviews(res.reviews);
        setReviewsSkip(skip + res.reviews.length);
      })
      .catch(() => {})
      .finally(() => {
        setReviewsLoading(false);
        setReviewsLoadMore(false);
      });
  };

  useEffect(() => {
    if (!clinicId || !doctorId) return;
    loadReviews(0, 3, false);
  }, [clinicId, doctorId]);

  const onReviewSuccess = () => {
    loadReviews(0, 3, false);
    if (doctorRating) {
      const count = doctorRating.count + 1;
      const avg = (doctorRating.avg * doctorRating.count + 5) / count;
      setDoctorRating({ avg: Math.round(avg * 10) / 10, count });
    }
  };

  const openChat = async () => {
    if (chatOpening) return;

    if (!clinicId || !doctorId) {
      Alert.alert(
        language === 'ru' ? 'Ошибка' : language === 'en' ? 'Error' : 'Xatolik',
        language === 'ru'
          ? 'Не удалось определить врача. Попробуйте ещё раз.'
          : language === 'en'
            ? 'Could not identify the doctor. Please try again.'
            : 'Shifokorni aniqlab bo\u2018lmadi. Qayta urinib ko\u2018ring.',
      );
      return;
    }

    if (!token) {
      Alert.alert(
        language === 'ru' ? 'Войдите в аккаунт' : language === 'en' ? 'Sign in required' : 'Hisobga kiring',
        language === 'ru'
          ? 'Чтобы написать врачу, войдите в свой аккаунт.'
          : language === 'en'
            ? 'Please sign in to message the doctor.'
            : 'Shifokorga yozish uchun avval hisobingizga kiring.',
        [
          { text: language === 'ru' ? 'Отмена' : language === 'en' ? 'Cancel' : 'Bekor qilish', style: 'cancel' },
          {
            text: language === 'ru' ? 'Войти' : language === 'en' ? 'Sign in' : 'Kirish',
            onPress: () => router.push('/(auth)/login'),
          },
        ],
      );
      return;
    }

    setChatOpening(true);
    try {
      const conv = await openConversationWithDoctor(clinicId, doctorId);
      router.push({ pathname: '/chat/[id]', params: { id: conv._id } });
    } catch (e) {
      const apiMsg = getApiErrorMessage(e);
      Alert.alert(
        language === 'ru' ? 'Не удалось открыть чат' : language === 'en' ? 'Could not open chat' : 'Chatni ochib bo\u2018lmadi',
        apiMsg ||
          (language === 'ru'
            ? 'Проверьте подключение к интернету и попробуйте ещё раз.'
            : language === 'en'
              ? 'Please check your connection and try again.'
              : 'Internet ulanishini tekshirib, qayta urinib ko\u2018ring.'),
      );
    } finally {
      setChatOpening(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.root, { backgroundColor: tokens.colors.background }]}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="chevron-back" onPress={() => router.back()} />
        </View>
        <View style={{ padding: 20, alignItems: 'center' }}>
          <SkeletonBlock width={140} height={140} radius={70} />
          <View style={{ height: 20 }} />
          <SkeletonBlock width={200} height={22} />
          <View style={{ height: 8 }} />
          <SkeletonBlock width={140} height={14} />
        </View>
      </View>
    );
  }

  if (error || !doctor) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.colors.background }]}>
        <Text style={{ color: tokens.colors.error, marginBottom: 12 }}>{t.noResultsFound}</Text>
        <Button title={t.back ?? 'Back'} variant="outline" onPress={() => router.back()} />
      </View>
    );
  }

  const hasSchedule = !!doctor.schedule?.weekly?.length;
  const homeVisitOn = isHomeVisitOn(doctor.homeVisitEnabled);

  return (
    <View style={[styles.root, { backgroundColor: tokens.colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 200 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={tokens.gradients.cool as [string, string, ...string[]]}
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
        >
          <View style={styles.topBar}>
            <IconButton icon="chevron-back" onPress={() => router.back()} />
            <IconButton icon="share-social-outline" onPress={() => {}} />
          </View>

          <View style={styles.profile}>
            <View style={[styles.avatarWrap, { backgroundColor: tokens.colors.backgroundCard }]}>
              <Image
                source={{ uri: doctor.avatarUrl || DEFAULT_AVATAR }}
                style={styles.avatar}
              />
              <View style={[styles.onlineDot, { borderColor: tokens.colors.backgroundCard }]} />
            </View>

            <Text style={[tokens.type.titleXl, { color: tokens.colors.text, marginTop: 14, textAlign: 'center' }]}>
              {doctor.fullName}
            </Text>
            <View style={[styles.specPill, { backgroundColor: tokens.colors.backgroundCard }]}>
              <Icon name="medkit" size={12} color={tokens.brand.iris} />
              <Text style={{ color: tokens.brand.iris, fontSize: 12, fontWeight: '700' }}>{doctor.specialty}</Text>
            </View>

            <View style={[styles.statsRow, { backgroundColor: tokens.colors.backgroundCard }]}>
              {reviewsOn ? (
              <>
              <View style={styles.statCell}>
                <Text style={[tokens.type.titleLg, { color: tokens.colors.text }]}>
                  {doctorRating?.avg?.toFixed(1) ?? '—'}
                </Text>
                <Text style={{ color: tokens.colors.textTertiary, fontSize: 11, fontWeight: '600' }}>
                  {language === 'uz' ? 'Reyting' : 'Рейтинг'}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: tokens.colors.border }]} />
              <View style={styles.statCell}>
                <Text style={[tokens.type.titleLg, { color: tokens.colors.text }]}>
                  {doctorRating?.count ?? 0}
                </Text>
                <Text style={{ color: tokens.colors.textTertiary, fontSize: 11, fontWeight: '600' }}>
                  {doctorRating?.count
                    ? language === 'uz'
                      ? `${doctorRating.count} sharh asosida`
                      : `По ${doctorRating.count} отзывам`
                    : language === 'uz'
                      ? 'Sharhlar'
                      : 'Отзывы'}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: tokens.colors.border }]} />
              </>
              ) : null}
              <View style={styles.statCell}>
                <Text style={[tokens.type.titleLg, { color: tokens.colors.text }]}>
                  {doctor.serviceIds?.length ?? 0}
                </Text>
                <Text style={{ color: tokens.colors.textTertiary, fontSize: 11, fontWeight: '600' }}>
                  {language === 'uz' ? 'Xizmat' : 'Услуг'}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={{ padding: 20, gap: 14 }}>
          {doctor.bio ? (
            <Card>
              <Text style={[tokens.type.caption, { color: tokens.colors.textTertiary, marginBottom: 6 }]}>
                {language === 'uz' ? "Haqida" : 'О враче'}
              </Text>
              <Text style={{ color: tokens.colors.text, fontSize: 14, lineHeight: 22 }}>{doctor.bio}</Text>
            </Card>
          ) : null}

          {hasSchedule ? (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Icon name="calendar-outline" size={14} color={tokens.brand.iris} />
                <Text style={[tokens.type.caption, { color: tokens.colors.textTertiary }]}>
                  {language === 'uz' ? 'Ish jadvali' : language === 'en' ? 'Working hours' : 'График работы'}
                </Text>
              </View>
              <WorkingHoursList
                weekly={doctor.schedule?.weekly}
                language={language}
                textColor={tokens.colors.text}
                secondaryColor={tokens.colors.textTertiary}
                borderColor={tokens.colors.borderLight}
                accentColor={tokens.brand.iris}
                accentBg={tokens.colors.backgroundSecondary}
              />
            </Card>
          ) : null}

          <Card>
            <Text style={[tokens.type.caption, { color: tokens.colors.textTertiary, marginBottom: 10 }]}>
              {t.reviews}
            </Text>
            {!reviewsOn ? (
              <FeatureNotice kind="reviews" compact />
            ) : (
            <>
            {reviewsLoading && reviews.length === 0 ? (
              <ActivityIndicator size="small" color={tokens.brand.iris} />
            ) : reviews.length === 0 ? (
              <Text style={{ color: tokens.colors.textTertiary, fontSize: 13 }}>
                {language === 'uz' ? "Hozircha sharhlar yo'q" : 'Пока нет отзывов'}
              </Text>
            ) : (
              reviews.map((r) => (
                <View
                  key={r._id}
                  style={[styles.reviewRow, { borderBottomColor: tokens.colors.borderLight }]}
                >
                  <ReviewerHeader
                    review={r}
                    language={language}
                    textColor={tokens.colors.text}
                    secondaryColor={tokens.colors.textTertiary}
                    starColor={tokens.brand.amber}
                    size="sm"
                  />
                  {r.text ? (
                    <Text style={{ color: tokens.colors.text, fontSize: 13, lineHeight: 18, marginTop: 8 }}>
                      {r.text}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
            {reviewsTotal > reviews.length ? (
              <TouchableOpacity
                onPress={() => loadReviews(reviewsSkip, 10, true)}
                disabled={reviewsLoadMore}
                style={{ alignItems: 'center', marginTop: 10 }}
              >
                {reviewsLoadMore ? (
                  <ActivityIndicator size="small" color={tokens.brand.iris} />
                ) : (
                  <Text style={{ color: tokens.brand.iris, fontWeight: '700', fontSize: 13 }}>
                    {t.loadMoreReviews ?? 'Load more'}
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => setReviewSheetVisible(true)}
              style={[styles.writeReview, { borderColor: tokens.brand.iris }]}
            >
              <Icon name="star-outline" size={16} color={tokens.brand.iris} />
              <Text style={{ color: tokens.brand.iris, fontWeight: '700', fontSize: 13 }}>
                {t.writeReview ?? 'Write review'}
              </Text>
            </TouchableOpacity>
            </>
            )}
          </Card>
        </View>
      </ScrollView>

      <View style={[styles.ctaBar, { backgroundColor: tokens.colors.background, borderTopColor: tokens.colors.border, paddingBottom: insets.bottom + 10 }]}>
        {homeVisitOn ? (
          <Button
            title={language === 'uz' ? 'Uyga chaqirish' : language === 'en' ? 'Home visit' : 'Вызов на дом'}
            variant="outline"
            leftIcon="home-outline"
            onPress={() =>
              router.push({
                pathname: '/home-visit-request',
                params: { doctorId: doctorId as string, clinicId: clinicId as string },
              })
            }
            fullWidth
            size="md"
            style={{ marginBottom: 10 }}
          />
        ) : (
          <FeatureNotice kind="homeVisit" compact style={{ marginBottom: 10 }} />
        )}
        {!bookingOn ? <FeatureNotice kind="booking" compact style={{ marginBottom: 10 }} /> : null}
        <View style={styles.ctaRow}>
        <Button
          title={language === 'uz' ? 'Yozish' : language === 'en' ? 'Write' : 'Написать'}
          variant="outline"
          leftIcon="chatbubble-ellipses-outline"
          onPress={openChat}
          loading={chatOpening}
          disabled={chatOpening}
          fullWidth={false}
          style={{ flex: 1 }}
          size="md"
        />
        {bookingOn ? (
          <Button
            title={language === 'uz' ? 'Bron qilish' : 'Записаться'}
            variant="gradient"
            rightIcon="arrow-forward"
            onPress={() =>
              router.push({
                pathname: '/book-doctor',
                params: { doctorId: doctorId as string, clinicId: clinicId as string },
              })
            }
            fullWidth={false}
            style={{ flex: 1.2 }}
            size="md"
          />
        ) : null}
        </View>
      </View>

      <ReviewBottomSheet
        visible={reviewSheetVisible && reviewsOn}
        onClose={() => setReviewSheetVisible(false)}
        onSuccess={onReviewSuccess}
        clinicId={clinicId ?? ''}
        doctorId={doctorId ?? undefined}
        target="doctor"
        entityName={doctor.fullName}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 26,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profile: { alignItems: 'center', marginTop: 6 },
  avatarWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f1a4a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  avatar: { width: 116, height: 116, borderRadius: 58 },
  onlineDot: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#34d399',
    borderWidth: 3,
  },
  specPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
  },
  statsRow: {
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginTop: 18,
    borderRadius: 20,
    alignSelf: 'stretch',
    shadowColor: '#0f1a4a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statDivider: { width: StyleSheet.hairlineWidth, height: '60%', alignSelf: 'center' },
  reviewRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  writeReview: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  ctaBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingTop: 12,
    flexDirection: 'column',
    gap: 0,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
