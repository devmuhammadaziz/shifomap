import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '../../components/icons/Icon';
import { useAuthStore } from '../../store/auth-store';
import { getTranslations } from '../../lib/translations';
import { getServiceFilterOptions } from '../../lib/api';

const ICONS = ['pulse', 'medkit', 'heart', 'headset', 'fitness', 'flask', 'bandage', 'eyedrop'] as const;

type Cat = { _id: string; name: string };

const Specialties = () => {
  const language = useAuthStore((s) => s.language);
  const t = getTranslations(language);
  const router = useRouter();
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getServiceFilterOptions()
      .then((opts) => {
        if (!cancelled) setCats((opts.categories ?? []).slice(0, 8));
      })
      .catch(() => {
        if (!cancelled) setCats([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>{t.quickCategories}</Text>
        <ActivityIndicator style={{ marginLeft: 20 }} color="#14228e" />
      </View>
    );
  }

  if (!cats.length) return null;

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>{t.quickCategories}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {cats.map((item, index) => (
          <TouchableOpacity
            key={item._id}
            style={[styles.chip, index === 0 && styles.chipActive]}
            onPress={() =>
              router.push({
                pathname: '/services-results',
                params: { categoryId: item._id },
              })
            }
          >
            <Icon
              name={ICONS[index % ICONS.length]}
              size={20}
              color={index === 0 ? '#ffffff' : '#a1a1aa'}
              style={styles.chipIcon}
            />
            <Text style={[styles.chipText, index === 0 && styles.chipTextActive]} numberOfLines={1}>
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionContainer: { marginTop: 24, paddingHorizontal: 0 },
  sectionTitle: {
    color: '#a1a1aa',
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 15,
    paddingHorizontal: 20,
  },
  scrollContent: { paddingHorizontal: 20 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    maxWidth: 220,
  },
  chipActive: { backgroundColor: '#14228e', borderColor: '#14228e' },
  chipIcon: { marginRight: 8 },
  chipText: { color: '#a1a1aa', fontSize: 14, fontWeight: '500', flexShrink: 1 },
  chipTextActive: { color: '#ffffff' },
});

export default Specialties;
