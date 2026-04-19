import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { generateFeedback, getFeedbackBySession } from '../api/feedback';
import { generateAdaptiveScenario } from '../api/ai';
import { createScenario } from '../api/scenarios';
import type { Feedback, Scenario, TranscriptEntry } from '../types';

// ─── מסך 4: פידבק ────────────────────────────────────────────────────────────
// זרימה:
// 1. שולף מ-sessionStorage: תמליל + תסריט + agentId
// 2. שולח ל-GPT-4o (דרך השרת) לניתוח
// 3. מציג: ציון כולל, ציון לכל קריטריון, חוזקות, נקודות לשיפור, סיכום

export default function FeedbackPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  // ─── נתונים מ-sessionStorage ──────────────────────────────────────────────
  const scenario: Scenario = JSON.parse(
    sessionStorage.getItem('selectedScenario') ?? '{}',
  );
  const agentId = sessionStorage.getItem('agentId') ?? '';
  const transcript: TranscriptEntry[] = JSON.parse(
    sessionStorage.getItem('sessionTranscript') ?? '[]',
  );

  const agentName = sessionStorage.getItem('agentName') ?? 'נציג';

  // ─── State ───────────────────────────────────────────────────────────────
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);
  const [adaptiveError, setAdaptiveError] = useState<string | null>(null);

  // ─── שליחה ל-GPT-4o וקבלת פידבק ─────────────────────────────────────────
  // קודם בודק אם פידבק כבר קיים — אם כן, משתמש בו (לא מייצר מחדש בכל ריענון)
  useEffect(() => {
    const load = async () => {
      try {
        // נסה לקבל פידבק קיים קודם
        const existing = await getFeedbackBySession(sessionId!).catch(() => null);
        if (existing) {
          setFeedback(existing);
          return;
        }
        // אין פידבק קיים — ייצר חדש
        const fb = await generateFeedback({
          sessionId: sessionId!,
          agentId,
          scenarioId: scenario._id,
          scenarioName: scenario.name,
          evaluationCriteria: scenario.evaluationCriteria ?? [],
          transcript,
        });
        setFeedback(fb);
      } catch (err) {
        console.error(err);
        setError('שגיאה בקבלת הפידבק — נסה שוב');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sessionId]);

  // ─── תסריט אדפטיבי: נציג שנכשל → GPT-4o יוצר תסריט חדש ────────────────
  const handleAdaptiveScenario = async () => {
    if (!feedback) return;
    setAdaptiveLoading(true);
    setAdaptiveError(null);
    try {
      // שלב 1: GPT-4o יוצר תוכן חדש לפי האזורים החלשים
      const adaptive = await generateAdaptiveScenario({
        originalScenarioName: scenario.name,
        weakAreas: feedback.weakAreas,
        agentName,
      });

      // שלב 2: שומר תסריט חדש ב-DB — מבוסס על המקורי עם שינויים מותאמים
      const newScenario = await createScenario({
        name: `תסריט מותאם — ${scenario.name}`,
        description: `תסריט שנוצר אוטומטית עבור ${agentName} לחיזוק: ${feedback.weakAreas.join(', ')}`,
        category: scenario.category,
        difficulty: adaptive.difficulty as 'easy' | 'medium' | 'hard',
        systemPrompt: scenario.systemPrompt,
        scenarioContext: adaptive.scenarioContext,
        behaviorRules: adaptive.behaviorRules,
        knowledgeBase: scenario.knowledgeBase,
        customerData: scenario.customerData,
        evaluationCriteria: scenario.evaluationCriteria,
        voiceConfig: scenario.voiceConfig,
        tags: [...(scenario.tags ?? []), 'אדפטיבי'],
      });

      // שלב 3: שומר ב-sessionStorage ועובר לסימולציה
      sessionStorage.setItem('selectedScenario', JSON.stringify(newScenario));
      navigate(`/simulation/${newScenario._id}`);
    } catch {
      setAdaptiveError('שגיאה ביצירת התסריט — נסה שוב');
    } finally {
      setAdaptiveLoading(false);
    }
  };

  // ─── עזר: צבע לפי ציון ──────────────────────────────────────────────────
  const scoreColor = (score: number) => {
    if (score >= 80) return '#00b894';
    if (score >= 60) return '#fdcb6e';
    return '#d63031';
  };

  // ─── מצב טעינה ───────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.centerCard}>
          <div style={styles.spinner} />
          <p style={styles.loadingText}>🤖 GPT-4o מנתח את השיחה שלך...</p>
          <p style={styles.loadingSubtext}>זה לוקח כ-10 שניות</p>
        </div>
      </div>
    );
  }

  // ─── מצב שגיאה ───────────────────────────────────────────────────────────
  if (error || !feedback) {
    return (
      <div style={styles.page}>
        <div style={styles.centerCard}>
          <p style={styles.errorText}>{error ?? 'שגיאה לא ידועה'}</p>
          <button style={styles.secondaryBtn} onClick={() => navigate('/scenarios')}>
            → חזרה לתסריטים
          </button>
        </div>
      </div>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* ─── כותרת ──────────────────────────────────────────────────── */}
        <div style={styles.pageHeader}>
          <button style={styles.secondaryBtn} onClick={() => navigate('/scenarios')}>
            → תסריט חדש
          </button>
          <h1 style={styles.pageTitle}>📊 פידבק</h1>
          <p style={styles.pageSubtitle}>{scenario.name}</p>
        </div>

        {/* ─── ציון כולל ──────────────────────────────────────────────── */}
        <div style={styles.scoreCard}>
          <div
            style={{
              ...styles.scoreBig,
              color: scoreColor(feedback.overallScore),
            }}
          >
            {feedback.overallScore}
          </div>
          <div style={styles.scoreOutOf}>/ 100</div>
          <div
            style={{
              ...styles.passBadge,
              background: feedback.passed
                ? 'rgba(0,184,148,0.15)'
                : 'rgba(214,48,49,0.15)',
              color: feedback.passed ? '#00b894' : '#d63031',
              border: `1px solid ${feedback.passed ? 'rgba(0,184,148,0.4)' : 'rgba(214,48,49,0.4)'}`,
            }}
          >
            {feedback.passed ? '✅ עברת' : '❌ לא עברת'}
          </div>
          <p style={styles.scoreSummary}>{feedback.summary}</p>
        </div>

        {/* ─── ציוני קריטריונים ───────────────────────────────────────── */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>ציונים לפי קריטריון</h2>
          <div style={styles.criteriaList}>
            {feedback.criteriaScores?.map((c) => (
              <div key={c.key} style={styles.criterionRow}>
                <div style={styles.criterionHeader}>
                  <span style={styles.criterionLabel}>{c.label}</span>
                  <span
                    style={{
                      ...styles.criterionScore,
                      color: scoreColor(c.score),
                    }}
                  >
                    {c.score}
                  </span>
                </div>
                {/* פס ציון */}
                <div style={styles.scoreBarBg}>
                  <div
                    style={{
                      ...styles.scoreBarFill,
                      width: `${c.score}%`,
                      background: scoreColor(c.score),
                    }}
                  />
                </div>
                {/* הערה */}
                {c.comment && (
                  <p style={styles.criterionComment}>{c.comment}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ─── חוזקות ─────────────────────────────────────────────────── */}
        {feedback.strengths?.length > 0 && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>✅ מה עשית טוב</h2>
            <ul style={styles.bulletList}>
              {feedback.strengths.map((s, i) => (
                <li key={i} style={styles.bulletItem}>
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ─── נקודות לשיפור ──────────────────────────────────────────── */}
        {feedback.improvements?.length > 0 && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>📈 לשיפור</h2>
            <ul style={styles.bulletList}>
              {feedback.improvements.map((s, i) => (
                <li key={i} style={{ ...styles.bulletItem, borderColor: '#fdcb6e' }}>
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ─── תסריט אדפטיבי — מוצג רק אם נכשל ──────────────────────── */}
        {!feedback.passed && (
          <div style={styles.adaptiveCard}>
            <h2 style={styles.adaptiveTitle}>🎯 לא עברת — קבל תסריט מותאם אישית</h2>
            <p style={styles.adaptiveDesc}>
              GPT-4o יצור עבורך תסריט חדש שמתמקד בדיוק באזורים החלשים שלך:
            </p>
            <div style={styles.weakAreasList}>
              {feedback.weakAreas.map((area) => (
                <span key={area} style={styles.weakAreaTag}>{area}</span>
              ))}
            </div>
            {adaptiveError && <p style={styles.adaptiveError}>{adaptiveError}</p>}
            <button
              style={styles.adaptiveBtn}
              onClick={handleAdaptiveScenario}
              disabled={adaptiveLoading}
            >
              {adaptiveLoading ? '⏳ יוצר תסריט...' : '🚀 צור תסריט מותאם והתחל'}
            </button>
          </div>
        )}

        {/* ─── כפתור תחתון ────────────────────────────────────────────── */}
        <div style={styles.bottomActions}>
          <button style={styles.primaryBtn} onClick={() => navigate('/scenarios')}>
            🔄 תרגל תסריט נוסף
          </button>
        </div>

      </div>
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
    padding: '32px 20px',
  },
  container: {
    maxWidth: 700,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  centerCard: {
    maxWidth: 400,
    margin: '120px auto',
    textAlign: 'center',
  },

  // ─── Loading ───────────────────────────────────────────────────────────────
  spinner: {
    width: 48,
    height: 48,
    border: '4px solid #2e3344',
    borderTop: '4px solid #6c5ce7',
    borderRadius: '50%',
    margin: '0 auto 20px',
    animation: 'spin 0.8s linear infinite',
  },
  loadingText: { color: '#e4e6ef', fontSize: 18, margin: '0 0 8px' },
  loadingSubtext: { color: '#8b8fa3', fontSize: 13, margin: 0 },
  errorText: { color: '#d63031', fontSize: 16, marginBottom: 16 },

  // ─── Page Header ──────────────────────────────────────────────────────────
  pageHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  pageTitle: {
    color: '#e4e6ef',
    fontSize: 26,
    fontWeight: 900,
    margin: 0,
  },
  pageSubtitle: {
    color: '#8b8fa3',
    fontSize: 14,
    margin: 0,
  },

  // ─── Score Card ───────────────────────────────────────────────────────────
  scoreCard: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 16,
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    padding: '28px 32px',
  },
  scoreBig: {
    fontSize: 72,
    fontWeight: 900,
    lineHeight: 1,
  },
  scoreOutOf: {
    color: '#8b8fa3',
    fontSize: 24,
    fontWeight: 700,
    marginRight: 8,
  },
  passBadge: {
    borderRadius: 20,
    fontSize: 15,
    fontWeight: 700,
    padding: '6px 18px',
  },
  scoreSummary: {
    color: '#8b8fa3',
    fontSize: 14,
    lineHeight: 1.7,
    margin: 0,
    width: '100%',
  },

  // ─── Section ──────────────────────────────────────────────────────────────
  section: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 12,
    padding: '20px 24px',
  },
  sectionTitle: {
    color: '#e4e6ef',
    fontSize: 16,
    fontWeight: 700,
    margin: '0 0 16px',
  },

  // ─── Criteria ─────────────────────────────────────────────────────────────
  criteriaList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  criterionRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  criterionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  criterionLabel: {
    color: '#e4e6ef',
    fontSize: 14,
    fontWeight: 600,
  },
  criterionScore: {
    fontSize: 18,
    fontWeight: 700,
  },
  scoreBarBg: {
    background: '#0f1117',
    borderRadius: 4,
    height: 6,
    overflow: 'hidden',
  },
  scoreBarFill: {
    borderRadius: 4,
    height: '100%',
    transition: 'width 0.6s ease',
  },
  criterionComment: {
    color: '#8b8fa3',
    fontSize: 13,
    lineHeight: 1.5,
    margin: 0,
    borderRight: '2px solid #2e3344',
    paddingRight: 8,
  },

  // ─── Bullet list ──────────────────────────────────────────────────────────
  bulletList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  bulletItem: {
    background: '#0f1117',
    borderRight: '3px solid #00b894',
    borderRadius: 6,
    color: '#e4e6ef',
    fontSize: 14,
    lineHeight: 1.6,
    padding: '10px 14px',
  },

  // ─── Bottom Actions ───────────────────────────────────────────────────────
  bottomActions: {
    display: 'flex',
    justifyContent: 'center',
    paddingBottom: 40,
  },
  primaryBtn: {
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    border: 'none',
    borderRadius: 12,
    color: 'white',
    cursor: 'pointer',
    fontSize: 16,
    fontWeight: 700,
    padding: '14px 40px',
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

  // ─── Adaptive Scenario ────────────────────────────────────────────────────
  adaptiveCard: {
    background: 'rgba(214,48,49,0.07)',
    border: '1px solid rgba(214,48,49,0.35)',
    borderRadius: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: '24px 28px',
  },
  adaptiveTitle: {
    color: '#e4e6ef',
    fontSize: 17,
    fontWeight: 700,
    margin: 0,
  },
  adaptiveDesc: {
    color: '#8b8fa3',
    fontSize: 14,
    lineHeight: 1.6,
    margin: 0,
  },
  weakAreasList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  weakAreaTag: {
    background: 'rgba(214,48,49,0.15)',
    border: '1px solid rgba(214,48,49,0.4)',
    borderRadius: 20,
    color: '#d63031',
    fontSize: 13,
    fontWeight: 600,
    padding: '4px 12px',
  },
  adaptiveBtn: {
    background: 'linear-gradient(135deg, #d63031, #e17055)',
    border: 'none',
    borderRadius: 10,
    color: 'white',
    cursor: 'pointer',
    fontSize: 15,
    fontWeight: 700,
    padding: '13px 28px',
    alignSelf: 'flex-start',
  },
  adaptiveError: {
    color: '#d63031',
    fontSize: 13,
    margin: 0,
  },
};
