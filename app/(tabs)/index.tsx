// app/(tabs)/index.tsx
import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator, Dimensions,
} from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import { supabase } from '@/lib/supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

type MediaItem = {
  id: string;
  media_type: 'book' | 'movie' | 'tv_show';
  title: string;
  creator: string;
  release_year: number;
};

type Event = {
  id: string;
  title: string;
  media_type: 'book' | 'movie' | 'tv_show' | 'mixed' | 'theme';
  theme: string | null;
  restaurant_name: string;
  restaurant_address: string;
  latitude: number;
  longitude: number;
  event_date: string;
  max_attendees: number;
  dietary_options: string[];
  event_media: MediaItem[];
};

// ─── Constants ────────────────────────────────────────────────────────────────

const SCREEN_HEIGHT = Dimensions.get('window').height;

const AUCKLAND_REGION = {
  latitude: -36.8485,
  longitude: 174.7633,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const PIN_COLOURS = ['#185FA5', '#1D9E75', '#D85A30', '#8B5CF6', '#DB2777'];

const MEDIA_META: Record<string, { emoji: string; label: string }> = {
  book:    { emoji: '📚', label: 'Book' },
  movie:   { emoji: '🎬', label: 'Movie' },
  tv_show: { emoji: '📺', label: 'TV Show' },
  mixed:   { emoji: '🎭', label: 'Mixed' },
  theme:   { emoji: '✨', label: 'Theme' },
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DiscoverScreen() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  useEffect(() => {
    fetchEvents();
  }, []);

  async function fetchEvents() {
    const { data, error } = await supabase
      .from('events')
      .select(`*, event_media(*)`)
      .gte('event_date', new Date().toISOString())
      .order('event_date', { ascending: true });

    if (error) {
      console.error('Error fetching events:', error.message);
    } else {
      setEvents(data ?? []);
    }
    setLoading(false);
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString('en-NZ', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function getMediaSummary(event: Event): string {
    if (event.theme) return event.theme;
    const items = event.event_media ?? [];
    if (items.length === 0) return 'TBA';
    const shown = items.slice(0, 2).map(m => m.title).join(', ');
    return items.length > 2 ? `${shown} +${items.length - 2} more` : shown;
  }

  // ─── Loading state ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#185FA5" />
        <Text style={styles.loadingText}>Finding events near you...</Text>
      </View>
    );
  }

  // ─── Main render ────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>

      {/* ── MAP ── */}
      <MapView style={styles.map} initialRegion={AUCKLAND_REGION}>
        {events.map((event, index) => (
          <Marker
            key={event.id}
            coordinate={{ latitude: event.latitude, longitude: event.longitude }}
            pinColor={PIN_COLOURS[index % PIN_COLOURS.length]}
            onPress={() => setSelectedEvent(event)}
          >
            <Callout tooltip>
              <View style={styles.callout}>
                <Text style={styles.calloutEmoji}>
                  {MEDIA_META[event.media_type]?.emoji}
                </Text>
                <Text style={styles.calloutTitle}>{event.title}</Text>
                <Text style={styles.calloutSub}>{getMediaSummary(event)}</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* ── EVENT LIST ── */}
      <View style={styles.listContainer}>
        <Text style={styles.listHeader}>
          {events.length} upcoming event{events.length !== 1 ? 's' : ''} near Auckland
        </Text>
        <FlatList
          data={events}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => {
            const meta = MEDIA_META[item.media_type] ?? MEDIA_META.mixed;
            const pinColour = PIN_COLOURS[index % PIN_COLOURS.length];

            return (
              <TouchableOpacity
                style={[
                  styles.eventCard,
                  selectedEvent?.id === item.id && styles.eventCardSelected,
                ]}
                onPress={() => setSelectedEvent(item)}
                activeOpacity={0.85}
              >
                {/* Colour strip on left edge */}
                <View style={[styles.colourStrip, { backgroundColor: pinColour }]} />

                <View style={styles.cardBody}>

                  {/* Media type badge */}
                  <View style={styles.topRow}>
                    <View style={[styles.typeBadge, { backgroundColor: pinColour + '22' }]}>
                      <Text style={[styles.typeBadgeText, { color: pinColour }]}>
                        {meta.emoji} {meta.label}
                      </Text>
                    </View>
                  </View>

                  {/* Event name */}
                  <Text style={styles.eventTitle}>{item.title}</Text>

                  {/* Theme OR individual media items */}
                  {item.theme ? (
                    <Text style={styles.themeLabel}>✨ Theme: {item.theme}</Text>
                  ) : (
                    <View style={styles.mediaList}>
                      {(item.event_media ?? []).map(m => (
                        <Text key={m.id} style={styles.mediaItem}>
                          {MEDIA_META[m.media_type]?.emoji} {m.title}
                          {m.creator ? ` · ${m.creator}` : ''}
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Date + restaurant pills */}
                  <View style={styles.pillRow}>
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>
                        📅 {formatDate(item.event_date)}
                      </Text>
                    </View>
                    <View style={[styles.pill, styles.pillGreen]}>
                      <Text style={[styles.pillText, styles.pillTextGreen]}>
                        📍 {item.restaurant_name}
                      </Text>
                    </View>
                  </View>

                  {/* Dietary options */}
                  {item.dietary_options?.length > 0 && (
                    <Text style={styles.dietary}>
                      🥗 {item.dietary_options.map(d => d.replace('_', ' ')).join(' · ')}
                    </Text>
                  )}

                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f0',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
  },

  // Map
  map: {
    height: SCREEN_HEIGHT * 0.45,
  },

  // Map pin callout bubble
  callout: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 10,
    minWidth: 160,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  calloutEmoji: {
    fontSize: 18,
    marginBottom: 4,
  },
  calloutTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1a1a1a',
    textAlign: 'center',
  },
  calloutSub: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
    textAlign: 'center',
  },

  // Event list
  listContainer: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  listHeader: {
    fontSize: 13,
    color: '#666',
    marginBottom: 10,
    fontWeight: '500',
  },

  // Event card
  eventCard: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 2,
  },
  eventCardSelected: {
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 5,
  },
  colourStrip: {
    width: 5,
  },
  cardBody: {
    flex: 1,
    padding: 12,
  },
  topRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  typeBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 6,
  },
  themeLabel: {
    fontSize: 12,
    color: '#555',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  mediaList: {
    marginBottom: 8,
    gap: 3,
  },
  mediaItem: {
    fontSize: 12,
    color: '#555',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  pill: {
    backgroundColor: '#EEF4FC',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    color: '#185FA5',
  },
  pillGreen: {
    backgroundColor: '#E4F5EE',
  },
  pillTextGreen: {
    color: '#1D9E75',
  },
  dietary: {
    fontSize: 11,
    color: '#888',
  },
});