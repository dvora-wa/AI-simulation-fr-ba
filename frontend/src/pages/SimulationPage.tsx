import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useRealtime } from '../hooks/useRealtime';
import { getScenarioPrompt } from '../api/scenarios';
import { createSession, completeSession, addTranscriptEntry } from '../api/sessions';
import type { Scenario, TranscriptEntry } from '../types';

// ─── מסך 3: הסימולציה ────────────────────────────────────────────────────────
// זרימה:
// 1. טוען פרומפט מהשרת + יוצר סשן
// 2. נציג לוחץ "התחל" → נפתח מיקרופון + חיבור WebRTC ל-OpenAI
// 3. שיחה קולית: AI = הלקוח, הנציג עונה
// 4. "סיום שיחה" → שמירה ומעבר לפידבק

export default function SimulationPage() {
  const { scenarioId } = useParams<{ scenarioId: string }>();
  const navigate = useNavigate();

  // ─── נתונים בסיסיים מ-sessionStorage ────────────────────────────────────
  const scenario = useMemo<Scenario>(
    () => JSON.parse(sessionStorage.getItem('selectedScenario') ?? '{}'),
    [],
  );
  const agentId = sessionStorage.getItem('agentId') ?? '';
  const agentName = sessionStorage.getItem('agentName') ?? 'נציג';

  // ─── State ───────────────────────────────────────────────────────────────
  const [instructions, setInstructions] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [timer, setTimer] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isEnding, setIsEnding] = useState(false);

  // ─── Refs ────────────────────────────────────────────────────────────────
  // sessionIdRef: גרסה ref של sessionId — כדי שה-callback לא יהיה stale
  const sessionIdRef = useRef<string | null>(null);
  // transcriptRef: גלילה אוטומטית לתחתית
  const transcriptContainerRef = useRef<HTMLDivElement>(null);

  // ─── שלב 1: טעינת פרומפט + יצירת סשן ───────────────────────────────────
  // רץ פעם אחת כשהמסך נטען
  useEffect(() => {
    const setup = async () => {
      try {
        // א. בקש מהשרת את הפרומפט המלא של התסריט
        const { prompt } = await getScenarioPrompt(scenarioId!);
        setInstructions(prompt);

        // ב. צור סשן בשרת (רשומה שמתעדת: מי, מה, מתי)
        const session = await createSession(agentId, scenarioId!);
        setSessionId(session._id);
        sessionIdRef.current = session._id;
      } catch (err) {
        setSetupError('שגיאה בטעינה — וודא שהשרת רץ ושה-agentId תקין');
        console.error(err);
      } finally {
        setLoadingSetup(false);
      }
    };
    setup();
  }, [scenarioId, agentId]);

  // ─── שלב 2: טיימר — רץ כל שנייה כשהשיחה פעילה ──────────────────────────
  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // ─── שלב 3: גלילה אוטומטית לתחתית כשמגיע תמלול חדש ─────────────────────
  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop =
        transcriptContainerRef.current.scrollHeight;
    }
  }, [transcript]);

  // ─── Callback: מה קורה כשמגיע שורת תמלול חדשה ──────────────────────────
  // מוגדר כ-useCallback עם [] כדי שיהיה יציב (לא ייוצר מחדש בכל render)
  // משתמש ב-sessionIdRef (ref) ולא ב-state, כדי תמיד לקרוא את הערך הנוכחי
  const handleTranscriptUpdate = useCallback((entry: TranscriptEntry) => {
    // הוסף לרשימה המקומית (לתצוגה)
    setTranscript((prev) => [...prev, entry]);
    // שמור גם בשרת (fire & forget — לא מחכים)
    if (sessionIdRef.current) {
      addTranscriptEntry(sessionIdRef.current, entry).catch(console.error);
    }
  }, []);

  // ─── useRealtime: ה-Hook שמנהל את חיבור ה-WebRTC ל-OpenAI ───────────────
  const realtimeOptions = useMemo(
    () => ({
      voice: scenario.voiceConfig?.voice ?? 'alloy',
      instructions,
      onTranscriptUpdate: handleTranscriptUpdate,
    }),
    [scenario.voiceConfig?.voice, instructions, handleTranscriptUpdate],
  );

  const {
    isConnected,
    isAISpeaking,
    isUserSpeaking,
    connectionStatus,
    startSession: startRealtime,
    endSession: endRealtime,
    error: realtimeError,
  } = useRealtime(realtimeOptions);

  // ─── "התחל שיחה": פותח מיקרופון + מתחבר ל-OpenAI ────────────────────────
  const handleStart = async () => {
    await startRealtime();
    setIsTimerRunning(true);
  };

  // ─── "סיום שיחה": סוגר חיבור, שומר, עובר לפידבק ─────────────────────────
  const handleEnd = async () => {
    if (!sessionId || isEnding) return;
    setIsEnding(true);
    setIsTimerRunning(false);

    // סגור חיבור WebRTC
    endRealtime();

    // שמור את התמליל ב-sessionStorage כדי שה-FeedbackPage יוכל להשתמש בו
    sessionStorage.setItem('sessionTranscript', JSON.stringify(transcript));

    try {
      // סמן סשן כ"הושלם" בשרת
      await completeSession(sessionId);
    } catch (err) {
      console.error('שגיאה בסגירת סשן:', err);
    }

    // עבור למסך הפידבק
    navigate(`/feedback/${sessionId}`);
  };

  // ─── עזר: פורמט טיימר לדקות:שניות ──────────────────────────────────────
  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ─── Render ───────────────────────────────────────────────────────────────

  // מצב טעינה ראשוני
  if (loadingSetup) {
    return (
      <div style={styles.page}>
        <div style={styles.centerCard}>
          <p style={styles.loadingText}>⏳ מכין סימולציה...</p>
        </div>
      </div>
    );
  }

  // מצב שגיאה בטעינה
  if (setupError) {
    return (
      <div style={styles.page}>
        <div style={styles.centerCard}>
          <p style={styles.errorText}>{setupError}</p>
          <button style={styles.secondaryBtn} onClick={() => navigate('/scenarios')}>
            → חזרה לתסריטים
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* ─── כותרת עליונה ─────────────────────────────────────────────── */}
      <div style={styles.header}>
        <div style={styles.headerRight}>
          <button
            style={styles.secondaryBtn}
            onClick={() => navigate('/scenarios')}
            disabled={isConnected}
          >
            → חזרה
          </button>
          <div>
            <p style={styles.headerLabel}>תסריט</p>
            <p style={styles.headerTitle}>{scenario.name}</p>
          </div>
        </div>

        <div style={styles.headerLeft}>
          {/* טיימר */}
          <div style={styles.timer}>{formatTime(timer)}</div>
          {/* שם הנציג */}
          <p style={styles.agentBadge}>🎧 {agentName}</p>
        </div>
      </div>

      {/* ─── גוף הדף: אינדיקטורים + תמליל ───────────────────────────── */}
      <div style={styles.body}>

        {/* ─── אינדיקטור מי מדבר ──────────────────────────────────────── */}
        <div style={styles.speakingRow}>
          {/* צד שמאל: ה-AI (הלקוח) */}
          <div style={styles.speakerBox}>
            <div
              style={{
                ...styles.speakerOrb,
                background: isAISpeaking
                  ? 'linear-gradient(135deg, #6c5ce7, #a29bfe)'
                  : '#2e3344',
                boxShadow: isAISpeaking
                  ? '0 0 24px rgba(108,92,231,0.6)'
                  : 'none',
                animation: isAISpeaking ? 'pulse 1.2s infinite' : 'none',
              }}
            >
              🧑
            </div>
            <p style={styles.speakerLabel}>
              {scenario.customerData?.customerName ?? 'לקוח'}
            </p>
            <p style={styles.speakerStatus}>
              {isAISpeaking ? '🔊 מדבר...' : ''}
            </p>
          </div>

          {/* באנר מרכזי: סטטוס חיבור */}
          <div style={styles.statusBadge}>
            {connectionStatus === 'idle' && '⚪ ממתין'}
            {connectionStatus === 'connecting' && '🟡 מתחבר...'}
            {connectionStatus === 'connected' && '🟢 שיחה פעילה'}
            {connectionStatus === 'error' && '🔴 שגיאה'}
          </div>

          {/* צד ימין: הנציג */}
          <div style={styles.speakerBox}>
            <div
              style={{
                ...styles.speakerOrb,
                background: isUserSpeaking
                  ? 'linear-gradient(135deg, #00b894, #00cec9)'
                  : '#2e3344',
                boxShadow: isUserSpeaking
                  ? '0 0 24px rgba(0,184,148,0.6)'
                  : 'none',
                animation: isUserSpeaking ? 'pulse 1.2s infinite' : 'none',
              }}
            >
              🎧
            </div>
            <p style={styles.speakerLabel}>{agentName}</p>
            <p style={styles.speakerStatus}>
              {isUserSpeaking ? '🎙️ מדבר...' : ''}
            </p>
          </div>
        </div>

        {/* ─── תמליל השיחה ───────────────────────────────────────────── */}
        <div style={styles.transcriptBox} ref={transcriptContainerRef}>
          {transcript.length === 0 ? (
            <p style={styles.transcriptEmpty}>
              {isConnected
                ? 'השיחה תתחיל בעוד רגע...'
                : 'לחץ "התחל שיחה" כדי להתחיל'}
            </p>
          ) : (
            transcript.map((entry, i) => (
              <div
                key={i}
                style={{
                  ...styles.transcriptEntry,
                  alignSelf:
                    entry.role === 'agent' ? 'flex-end' : 'flex-start',
                }}
              >
                <span style={styles.transcriptRole}>
                  {entry.role === 'agent' ? agentName : scenario.customerData?.customerName ?? 'לקוח'}
                </span>
                <div
                  style={{
                    ...styles.transcriptBubble,
                    background:
                      entry.role === 'agent' ? '#2d2847' : '#1e2433',
                    borderColor:
                      entry.role === 'agent' ? '#6c5ce7' : '#2e3344',
                  }}
                >
                  {entry.text}
                </div>
              </div>
            ))
          )}
        </div>

        {/* ─── שגיאת Realtime ──────────────────────────────────────────── */}
        {realtimeError && (
          <div style={styles.errorBanner}>{realtimeError}</div>
        )}

        {/* ─── כפתורי פעולה ────────────────────────────────────────────── */}
        <div style={styles.actions}>
          {!isConnected ? (
            <button
              style={styles.startBtn}
              onClick={handleStart}
              disabled={connectionStatus === 'connecting' || !instructions}
            >
              {connectionStatus === 'connecting' ? '⏳ מתחבר...' : '🎙️ התחל שיחה'}
            </button>
          ) : (
            <button
              style={styles.endBtn}
              onClick={handleEnd}
              disabled={isEnding}
            >
              {isEnding ? '⏳ שומר...' : '✅ סיום שיחה'}
            </button>
          )}
        </div>
      </div>

      {/* ─── CSS לאנימציית pulse ──────────────────────────────────────── */}
      <style>{`
        @keyframes pulse {
          0%   { transform: scale(1); }
          50%  { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#0f1117',
    fontFamily: 'Heebo, sans-serif',
    direction: 'rtl',
    display: 'flex',
    flexDirection: 'column',
  },
  centerCard: {
    margin: 'auto',
    textAlign: 'center',
    padding: 40,
  },
  loadingText: { color: '#8b8fa3', fontSize: 18 },
  errorText: { color: '#d63031', fontSize: 16, marginBottom: 16 },

  // ─── Header ────────────────────────────────────────────────────────────────
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 24px',
    borderBottom: '1px solid #2e3344',
    background: '#1a1d27',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
  },
  headerLabel: {
    color: '#8b8fa3',
    fontSize: 11,
    margin: 0,
    textTransform: 'uppercase',
  },
  headerTitle: {
    color: '#e4e6ef',
    fontSize: 16,
    fontWeight: 700,
    margin: 0,
  },
  timer: {
    background: '#0f1117',
    border: '1px solid #2e3344',
    borderRadius: 8,
    color: '#a29bfe',
    fontFamily: 'monospace',
    fontSize: 22,
    fontWeight: 700,
    padding: '4px 14px',
  },
  agentBadge: {
    color: '#00b894',
    fontSize: 13,
    margin: 0,
  },

  // ─── Body ──────────────────────────────────────────────────────────────────
  body: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    maxWidth: 800,
    margin: '0 auto',
    width: '100%',
    padding: '24px 20px',
    gap: 20,
  },

  // ─── Speaking indicators ───────────────────────────────────────────────────
  speakingRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  speakerBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  speakerOrb: {
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 28,
    height: 72,
    width: 72,
    transition: 'background 0.3s, box-shadow 0.3s',
  },
  speakerLabel: {
    color: '#e4e6ef',
    fontSize: 14,
    fontWeight: 700,
    margin: 0,
  },
  speakerStatus: {
    color: '#8b8fa3',
    fontSize: 12,
    margin: 0,
    height: 16,
  },
  statusBadge: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 20,
    color: '#8b8fa3',
    fontSize: 13,
    padding: '6px 16px',
    whiteSpace: 'nowrap',
  },

  // ─── Transcript ────────────────────────────────────────────────────────────
  transcriptBox: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    flex: 1,
    minHeight: 280,
    maxHeight: 360,
    overflowY: 'auto',
    padding: 16,
  },
  transcriptEmpty: {
    color: '#8b8fa3',
    fontSize: 14,
    margin: 'auto',
    textAlign: 'center',
  },
  transcriptEntry: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    maxWidth: '75%',
  },
  transcriptRole: {
    color: '#8b8fa3',
    fontSize: 11,
    fontWeight: 700,
  },
  transcriptBubble: {
    border: '1px solid',
    borderRadius: 10,
    color: '#e4e6ef',
    fontSize: 14,
    lineHeight: 1.6,
    padding: '10px 14px',
  },

  // ─── Error banner ──────────────────────────────────────────────────────────
  errorBanner: {
    background: 'rgba(214,48,49,0.1)',
    border: '1px solid rgba(214,48,49,0.3)',
    borderRadius: 8,
    color: '#d63031',
    fontSize: 13,
    padding: '10px 14px',
  },

  // ─── Action buttons ────────────────────────────────────────────────────────
  actions: {
    display: 'flex',
    justifyContent: 'center',
  },
  startBtn: {
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    border: 'none',
    borderRadius: 12,
    color: 'white',
    cursor: 'pointer',
    fontSize: 18,
    fontWeight: 700,
    padding: '16px 48px',
  },
  endBtn: {
    background: 'linear-gradient(135deg, #d63031, #e17055)',
    border: 'none',
    borderRadius: 12,
    color: 'white',
    cursor: 'pointer',
    fontSize: 18,
    fontWeight: 700,
    padding: '16px 48px',
  },
  secondaryBtn: {
    background: 'transparent',
    border: '1px solid #2e3344',
    borderRadius: 8,
    color: '#8b8fa3',
    cursor: 'pointer',
    fontSize: 13,
    padding: '8px 16px',
  },
};
