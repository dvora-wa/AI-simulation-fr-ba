import { useState, useRef, useCallback } from 'react';
import { getRealtimeToken } from '../api/ai';
import type { TranscriptEntry } from '../types';

// ─── הסבר: מה ה-Hook הזה עושה ────────────────────────────────────────────────
// זהו ה"מוח" של הסימולציה.
// הוא מנהל את כל החיבור ל-OpenAI Realtime API דרך WebRTC.
//
// הקומפוננטה SimulationPage תשתמש בו כך:
//   const { isConnected, isAISpeaking, startSession, endSession, transcript } = useRealtime();
// ─────────────────────────────────────────────────────────────────────────────

interface UseRealtimeOptions {
  voice: string;
  instructions: string;
  onTranscriptUpdate: (entry: TranscriptEntry) => void;
}

interface UseRealtimeReturn {
  isConnected: boolean;
  isAISpeaking: boolean;
  isUserSpeaking: boolean;
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'error';
  startSession: () => Promise<void>;
  endSession: () => void;
  error: string | null;
}

export const useRealtime = (options: UseRealtimeOptions): UseRealtimeReturn => {
  // ─── State — מה שמשפיע על התצוגה ──────────────────────────────────────────
  const [isConnected, setIsConnected] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  // ─── Refs — אובייקטים "חיים" שצריכים לשרוד בין renders ────────────────────
  // peerConnectionRef: החיבור WebRTC עצמו
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  // dataChannelRef: הערוץ לשליחת הוראות ל-OpenAI (פרומפט, הגדרות)
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  // audioRef: האלמנט שמנגן את הקול של ה-AI
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // mediaStreamRef: זרם הקול מהמיקרופון — שמרנו כדי לסגור אותו בסוף
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // ─── handleServerEvent: מגיב לכל אירוע שמגיע מ-OpenAI ───────────────────
  // OpenAI שולח אירועים כ-JSON דרך ה-DataChannel
  const handleServerEvent = useCallback((event: MessageEvent) => {
    try {
      const serverEvent = JSON.parse(event.data);

      switch (serverEvent.type) {

        // החיבור נפתח והסשן מוכן
        case 'session.created':
          setConnectionStatus('connected');
          setIsConnected(true);
          break;

        // הנציגה התחילה לדבר (OpenAI זיהה קול)
        case 'input_audio_buffer.speech_started':
          setIsUserSpeaking(true);
          setIsAISpeaking(false);
          break;

        // הנציגה הפסיקה לדבר
        case 'input_audio_buffer.speech_stopped':
          setIsUserSpeaking(false);
          break;

        // ה-AI מתחיל לענות — מנטרל מיקרופון כדי למנוע הד
        case 'response.created':
          setIsAISpeaking(true);
          mediaStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = false; });
          break;

        // שורה של תמלול מוכנה — מה ה-AI אמר
        case 'response.audio_transcript.done':
          if (serverEvent.transcript) {
            options.onTranscriptUpdate({
              role: 'customer',
              text: serverEvent.transcript,
            });
          }
          break;

        // תמלול של מה שהנציג אמר
        // מסנן תמלולי זבל — Whisper לפעמים מייצר "." או "Thanks" מרעשי רקע
        case 'conversation.item.input_audio_transcription.completed': {
          const text = serverEvent.transcript?.trim() ?? '';
          const isNoise = text.length < 3 || /^[.\s,!?]+$/.test(text);
          if (text && !isNoise) {
            options.onTranscriptUpdate({ role: 'agent', text });
          }
          break;
        }

        // ה-AI סיים לדבר — מחדש מיקרופון אחרי 400ms (מרווח כדי שהד לא יכנס)
        case 'response.done':
          setIsAISpeaking(false);
          setTimeout(() => {
            mediaStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = true; });
          }, 400);
          break;

        // שגיאה מ-OpenAI
        case 'error':
          setError(`שגיאת OpenAI: ${serverEvent.error?.message}`);
          setConnectionStatus('error');
          break;
      }
    } catch {
      // לא כל הודעה היא JSON — מתעלמים
    }
  }, [options]);

  // ─── startSession: פותח חיבור WebRTC ל-OpenAI ────────────────────────────
  const startSession = useCallback(async () => {
    try {
      setConnectionStatus('connecting');
      setError(null);

      // שלב 1: בקש רשות למיקרופון עם echo cancellation מלא
      // echoCancellation: מונע שה-AI ישמע את עצמו דרך המיקרופון
      // noiseSuppression: מסנן רעשי רקע
      // autoGainControl: מכוון עוצמה אוטומטית
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 24000,
        },
      });
      mediaStreamRef.current = mediaStream;

      // שלב 2: קבל token זמני מהBackend שלנו
      // הBackend פונה ל-OpenAI ומחזיר token חד-פעמי
      const tokenData = await getRealtimeToken(options.voice, options.instructions);
      const ephemeralKey = tokenData.client_secret.value;

      // שלב 3: צור אובייקט RTCPeerConnection — זה "הטלפון" שלנו
      const pc = new RTCPeerConnection();
      peerConnectionRef.current = pc;

      // שלב 4: כשמגיע קול מ-OpenAI — נגן אותו
      // ontrack נקרא כשהצד השני (OpenAI) מתחיל לשדר קול
      pc.ontrack = (event) => {
        const audio = new Audio();
        audio.srcObject = event.streams[0];
        audio.play();
        audioRef.current = audio;
      };

      // שלב 5: הוסף את המיקרופון לחיבור — OpenAI ישמע את הנציגה
      mediaStream.getTracks().forEach(track => pc.addTrack(track, mediaStream));

      // שלב 6: צור DataChannel לשליחת הוראות ל-OpenAI
      // "oai-events" הוא השם שOpenAI מצפה לו
      const dc = pc.createDataChannel('oai-events');
      dataChannelRef.current = dc;
      // כשהערוץ נפתח — שלח הגדרות Session
      // הנציג מתחיל את השיחה ("שלום, ביטוח ישיר..."), ה-AI-לקוח יגיב אחרי שהנציג ידבר
      dc.onopen = () => sendSessionUpdate(dc);
      // כשמגיע אירוע — טפל בו
      dc.onmessage = handleServerEvent;

      // שלב 7: צור SDP Offer — "הצעת החיבור" שלנו ל-OpenAI
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // שלב 8: שלח את ה-Offer ישירות ל-OpenAI עם ה-token
      // OpenAI מחזיר SDP Answer — "אישור החיבור"
      const sdpResponse = await fetch(
        'https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ephemeralKey}`,
            'Content-Type': 'application/sdp',
          },
          body: offer.sdp,
        },
      );

      const answerSdp = await sdpResponse.text();

      // שלב 9: הגדר את ה-Answer — "קיבלתי, מתחברים"
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      // ✓ החיבור פתוח! השיחה יכולה להתחיל

    } catch (err) {
      setConnectionStatus('error');
      setError(`שגיאה בפתיחת חיבור: ${(err as Error).message}`);
    }
  }, [options, handleServerEvent]);

  // ─── sendSessionUpdate: שולח הגדרות לOpenAI אחרי פתיחת החיבור ──────────
  // זה המקום שבו הפרומפט מגיע ל-AI
  const sendSessionUpdate = (dc: RTCDataChannel
    
  ) => {
    const event = {
      type: 'session.update',
      session: {
        instructions: options.instructions, // הפרומפט של התסריט
        voice: options.voice,               // הקול שנבחר
        input_audio_transcription: { model: 'whisper-1', language: 'he' }, // תמלול בעברית בלבד
        turn_detection: {
          type: 'server_vad',         // OpenAI מזהה לבד מתי לענות
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 1200,  // 1.2 שניות שקט = תורו של ה-AI (מספיק זמן לנציג לחשוב)
        },
      },
    };
    dc.send(JSON.stringify(event));
  };

  // ─── endSession: סוגר את כל החיבורים בצורה נקייה ────────────────────────
  const endSession = useCallback(() => {
    // עצור את המיקרופון — הנורה הירוקה כבה
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    // עצור את הקול של ה-AI
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
    // סגור את הDataChannel
    dataChannelRef.current?.close();
    // סגור את חיבור ה-WebRTC
    peerConnectionRef.current?.close();

    // אפס את כל הstate
    setIsConnected(false);
    setIsAISpeaking(false);
    setIsUserSpeaking(false);
    setConnectionStatus('idle');
  }, []);

  return {
    isConnected,
    isAISpeaking,
    isUserSpeaking,
    connectionStatus,
    startSession,
    endSession,
    error,
  };
};
