import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

type AvailableVoice = Awaited<ReturnType<typeof Speech.getAvailableVoicesAsync>>[number];

export type VoiceStyle = 'robotic' | 'natural';

/** 'robotic' is the original tuning; 'natural' uses the voice as designed. */
const STYLE_OPTIONS: Record<VoiceStyle, { pitch: number; rate: number }> = {
  robotic: { pitch: 0.78, rate: 0.86 },
  natural: { pitch: 1.0, rate: 0.95 },
};

/** New, separate key: the existing preference and session keys are untouched. */
const VOICE_STORAGE_KEY = '@reminder-afk/voice';

export type VoicePreference = { voiceId: string | null; style: VoiceStyle };

const DEFAULT_VOICE_PREFERENCE: VoicePreference = { voiceId: null, style: 'robotic' };

let cachedPreference: VoicePreference | null = null;

export async function loadVoicePreference(): Promise<VoicePreference> {
  if (cachedPreference) {
    return cachedPreference;
  }
  try {
    const raw = await AsyncStorage.getItem(VOICE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<VoicePreference>) : {};
    cachedPreference = {
      voiceId: typeof parsed.voiceId === 'string' ? parsed.voiceId : null,
      style: parsed.style === 'natural' ? 'natural' : 'robotic',
    };
  } catch {
    cachedPreference = DEFAULT_VOICE_PREFERENCE;
  }
  return cachedPreference;
}

export async function saveVoicePreference(preference: VoicePreference): Promise<void> {
  cachedPreference = preference;
  await AsyncStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(preference));
}

export type VoiceOption = { id: string; name: string; language: string; enhanced: boolean };

/** English voices installed on this device, best first. */
export async function listEnglishVoicesAsync(): Promise<VoiceOption[]> {
  const voices = await Speech.getAvailableVoicesAsync();
  return voices
    .filter((voice) => voice.language.toLowerCase().startsWith('en'))
    .sort((a, b) => scoreVoice(b) - scoreVoice(a) || a.language.localeCompare(b.language))
    .map((voice) => ({
      id: voice.identifier,
      name: voice.name,
      language: voice.language,
      enhanced: voice.quality === Speech.VoiceQuality.Enhanced,
    }));
}

let cachedVoiceId: string | undefined;
let voiceLookupPromise: Promise<string | undefined> | null = null;

function scoreVoice(voice: AvailableVoice) {
  let score = 0;
  const normalizedName = voice.name.toLowerCase();

  if (voice.language === 'en-US') {
    score += 4;
  } else if (voice.language.startsWith('en')) {
    score += 2;
  }

  if (normalizedName.includes('compact') || normalizedName.includes('default')) {
    score += 2;
  }

  if (normalizedName.includes('google') || normalizedName.includes('siri')) {
    score += 1;
  }

  if (normalizedName.includes('enhanced')) {
    score -= 1;
  }

  return score;
}

async function resolveVoiceId(): Promise<string | undefined> {
  if (cachedVoiceId !== undefined) {
    return cachedVoiceId;
  }

  if (!voiceLookupPromise) {
    voiceLookupPromise = Speech.getAvailableVoicesAsync()
      .then((voices) => {
        const sortedVoices = [...voices].sort((leftVoice, rightVoice) => {
          return scoreVoice(rightVoice) - scoreVoice(leftVoice);
        });

        cachedVoiceId = sortedVoices[0]?.identifier;
        return cachedVoiceId;
      })
      .catch(() => undefined)
      .finally(() => {
        voiceLookupPromise = null;
      });
  }

  return voiceLookupPromise;
}

export async function speakReminder(text: string, override?: Partial<VoicePreference>): Promise<void> {
  const saved = await loadVoicePreference();
  const style = override?.style ?? saved.style;
  const voiceId = override?.voiceId ?? saved.voiceId ?? (await resolveVoiceId());

  await Speech.stop().catch(() => undefined);
  Speech.speak(text, {
    language: 'en-US',
    ...STYLE_OPTIONS[style],
    ...(voiceId ? { voice: voiceId } : {}),
  });
}

export async function stopReminderSpeech(): Promise<void> {
  await Speech.stop().catch(() => undefined);
}
