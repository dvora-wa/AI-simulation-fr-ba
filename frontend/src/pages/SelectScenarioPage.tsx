import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getScenarios } from '../api/scenarios';
import type { Scenario } from '../types';

// ─── מסך 2: בחירת תסריט ──────────────────────────────────────────────────────
// מסך זה מביא את רשימת התסריטים מהBackend ומציג אותם.
// זה יוכיח שהחיבור בין Frontend ל-Backend עובד.
// הנציג בוחר תסריט → עוברים למסך הסימולציה עם ה-ID של התסריט.

const DIFFICULTY_LABEL: Record<string, string> = {
  easy: 'קל',
  medium: 'בינוני',
  hard: 'קשה',
};

const DIFFICULTY_COLOR: Record<string, string> = {
  easy: '#00b894',
  medium: '#fdcb6e',
  hard: '#d63031',
};

export default function SelectScenarioPage() {
  const navigate = useNavigate();

  // scenarios: הרשימה שמגיעה מהBackend
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  // loading: האם אנחנו ממתינים לתשובה מהBackend?
  const [loading, setLoading] = useState(true);
  // error: הודעת שגיאה אם הBackend לא ענה
  const [error, setError] = useState<string | null>(null);

  // useEffect רץ פעם אחת כשהמסך נטען — מביא את התסריטים
  useEffect(() => {
    getScenarios()
      .then(setScenarios)
      .catch(() => setError('לא הצלחנו לטעון תסריטים — וודא שהשרת רץ'))
      .finally(() => setLoading(false));
  }, []);

  const selectScenario = (scenario: Scenario) => {
    // שומרים את פרטי התסריט לשימוש במסך הסימולציה
    sessionStorage.setItem('selectedScenario', JSON.stringify(scenario));
    navigate(`/simulation/${scenario._id}`);
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <button style={styles.backBtn} onClick={() => navigate('/')}>
          → חזרה
        </button>

        <h1 style={styles.title}>בחרי תסריט לתרגול</h1>
        <p style={styles.subtitle}>כל תסריט הוא שיחה עם לקוח אחר</p>

        {/* מצב טעינה */}
        {loading && <p style={styles.status}>⏳ טוען תסריטים מהשרת...</p>}

        {/* מצב שגיאה */}
        {error && <p style={styles.errorMsg}>❌ {error}</p>}

        {/* רשימת תסריטים */}
        {!loading && !error && (
          <div style={styles.grid}>
            {scenarios.map((scenario) => (
              <div
                key={scenario._id}
                style={styles.card}
                onClick={() => selectScenario(scenario)}
              >
                <div style={styles.cardTop}>
                  <span
                    style={{
                      ...styles.diffBadge,
                      background: DIFFICULTY_COLOR[scenario.difficulty] + '22',
                      color: DIFFICULTY_COLOR[scenario.difficulty],
                      border: `1px solid ${DIFFICULTY_COLOR[scenario.difficulty]}44`,
                    }}
                  >
                    {DIFFICULTY_LABEL[scenario.difficulty]}
                  </span>
                  <span style={styles.category}>{scenario.category}</span>
                </div>

                <h2 style={styles.cardTitle}>{scenario.name}</h2>
                <p style={styles.cardDesc}>{scenario.description}</p>

                <div style={styles.cardFooter}>
                  <span style={styles.voiceTag}>
                    🎙️ קול: {scenario.voiceConfig?.voice}
                  </span>
                  <span style={styles.criteriaTag}>
                    📋 {scenario.evaluationCriteria?.length} קריטריונים
                  </span>
                </div>

                <button style={styles.startBtn}>התחל סימולציה ←</button>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && scenarios.length === 0 && (
          <p style={styles.status}>אין תסריטים זמינים כרגע</p>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#0f1117',
    fontFamily: 'Heebo, sans-serif',
    direction: 'rtl',
    padding: '32px 20px',
  },
  container: {
    maxWidth: 900,
    margin: '0 auto',
  },
  backBtn: {
    background: 'transparent',
    border: '1px solid #2e3344',
    borderRadius: 8,
    color: '#8b8fa3',
    cursor: 'pointer',
    fontSize: 14,
    padding: '8px 16px',
    marginBottom: 32,
  },
  title: {
    color: '#e4e6ef',
    fontSize: 28,
    fontWeight: 900,
    margin: '0 0 8px',
  },
  subtitle: {
    color: '#8b8fa3',
    fontSize: 15,
    margin: '0 0 32px',
  },
  status: {
    color: '#8b8fa3',
    fontSize: 16,
    textAlign: 'center',
    padding: 40,
  },
  errorMsg: {
    color: '#d63031',
    background: 'rgba(214,48,49,0.1)',
    border: '1px solid rgba(214,48,49,0.3)',
    borderRadius: 10,
    padding: '16px 20px',
    fontSize: 15,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 20,
  },
  card: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 14,
    padding: '24px 20px',
    cursor: 'pointer',
    transition: 'border-color 0.2s',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  cardTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  diffBadge: {
    fontSize: 11,
    fontWeight: 700,
    padding: '3px 10px',
    borderRadius: 20,
  },
  category: {
    color: '#8b8fa3',
    fontSize: 12,
  },
  cardTitle: {
    color: '#e4e6ef',
    fontSize: 17,
    fontWeight: 700,
    margin: 0,
    lineHeight: 1.4,
  },
  cardDesc: {
    color: '#8b8fa3',
    fontSize: 13,
    lineHeight: 1.6,
    margin: 0,
    flexGrow: 1,
  },
  cardFooter: {
    display: 'flex',
    gap: 12,
  },
  voiceTag: {
    color: '#6c5ce7',
    fontSize: 12,
  },
  criteriaTag: {
    color: '#00cec9',
    fontSize: 12,
  },
  startBtn: {
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    border: 'none',
    borderRadius: 8,
    color: 'white',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 700,
    padding: '10px 16px',
    marginTop: 4,
  },
};
