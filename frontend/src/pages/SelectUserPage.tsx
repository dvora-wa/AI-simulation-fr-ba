import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAgents } from '../api/users';
import type { User } from '../types';

// ─── מסך 1: בחירת תפקיד ואחר כך שם נציג ─────────────────────────────────────
// שלב א: כפתורים — נציג / מנהל
// שלב ב (רק לנציג): רשימת נציגים מהשרת — לוחצים על שם → ממשיכים

type Step = 'role' | 'agent-picker';

export default function SelectUserPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('role');
  const [agents, setAgents] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ─── לחיצה על "נציג" — טוען רשימת נציגים ────────────────────────────────
  const handleAgentClick = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getAgents();
      setAgents(list);
      setStep('agent-picker');
    } catch {
      setError('לא הצלחנו לטעון נציגים — וודא שהשרת רץ');
    } finally {
      setLoading(false);
    }
  };

  // ─── לחיצה על שם נציג — שמירה ומעבר לתסריטים ────────────────────────────
  const selectAgent = (agent: User) => {
    sessionStorage.setItem('userRole', 'agent');
    sessionStorage.setItem('agentId', agent._id);
    sessionStorage.setItem('agentName', agent.name);
    navigate('/scenarios');
  };

  // ─── מסך ראשון: בחירת תפקיד ───────────────────────────────────────────────
  if (step === 'role') {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <h1 style={styles.title}>סימולטור מכירה AI</h1>
          <p style={styles.subtitle}>ביטוח ישיר — מערכת אימון נציגים</p>

          {error && <p style={styles.errorMsg}>{error}</p>}

          <div style={styles.buttonGroup}>
            <button
              style={styles.btnAgent}
              onClick={handleAgentClick}
              disabled={loading}
            >
              🎧 אני נציג
              <span style={styles.btnSub}>
                {loading ? 'טוען...' : 'כניסה לסימולציה'}
              </span>
            </button>

            <button
              style={styles.btnManager}
              onClick={() => {
                sessionStorage.setItem('userRole', 'manager');
                navigate('/dashboard');
              }}
            >
              📊 אני מנהל
              <span style={styles.btnSub}>כניסה לדאשבורד</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── מסך שני: בחירת שם נציג ───────────────────────────────────────────────
  return (
    <div style={styles.page}>
      <div style={{ ...styles.card, width: 480 }}>
        <button style={styles.backBtn} onClick={() => setStep('role')}>
          → חזרה
        </button>

        <h1 style={styles.title}>מי את/ה?</h1>
        <p style={styles.subtitle}>בחר את שמך מהרשימה</p>

        <div style={styles.agentList}>
          {agents.map((agent) => (
            <button
              key={agent._id}
              style={styles.agentBtn}
              onClick={() => selectAgent(agent)}
            >
              <span style={styles.agentAvatar}>
                {agent.name.charAt(0)}
              </span>
              <div style={styles.agentInfo}>
                <span style={styles.agentName}>{agent.name}</span>
                {agent.classId && (
                  <span style={styles.agentClass}>{agent.classId}</span>
                )}
              </div>
              <span style={styles.agentArrow}>←</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f1117 0%, #1a1d27 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'Heebo, sans-serif',
    direction: 'rtl',
  },
  card: {
    background: '#1a1d27',
    border: '1px solid #2e3344',
    borderRadius: 16,
    padding: '48px 40px',
    textAlign: 'center',
    width: 400,
  },
  title: {
    color: '#e4e6ef',
    fontSize: 28,
    fontWeight: 900,
    margin: '0 0 8px',
  },
  subtitle: {
    color: '#8b8fa3',
    fontSize: 14,
    margin: '0 0 32px',
  },
  errorMsg: {
    color: '#d63031',
    background: 'rgba(214,48,49,0.1)',
    border: '1px solid rgba(214,48,49,0.3)',
    borderRadius: 8,
    padding: '10px 14px',
    fontSize: 13,
    marginBottom: 16,
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  btnAgent: {
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    border: 'none',
    borderRadius: 12,
    color: 'white',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    fontSize: 18,
    fontWeight: 700,
    padding: '20px 24px',
    alignItems: 'center',
    opacity: 1,
  },
  btnManager: {
    background: 'linear-gradient(135deg, #00cec9, #00b894)',
    border: 'none',
    borderRadius: 12,
    color: 'white',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    fontSize: 18,
    fontWeight: 700,
    padding: '20px 24px',
    alignItems: 'center',
  },
  btnSub: {
    fontSize: 12,
    fontWeight: 400,
    opacity: 0.85,
    marginTop: 4,
  },
  backBtn: {
    background: 'transparent',
    border: '1px solid #2e3344',
    borderRadius: 8,
    color: '#8b8fa3',
    cursor: 'pointer',
    fontSize: 13,
    padding: '6px 14px',
    marginBottom: 24,
    display: 'block',
  },
  agentList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    textAlign: 'right',
  },
  agentBtn: {
    background: '#0f1117',
    border: '1px solid #2e3344',
    borderRadius: 10,
    color: '#e4e6ef',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    transition: 'border-color 0.2s',
    width: '100%',
  },
  agentAvatar: {
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    borderRadius: '50%',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
    fontWeight: 700,
    height: 40,
    width: 40,
    flexShrink: 0,
  },
  agentInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    flex: 1,
  },
  agentName: {
    fontSize: 15,
    fontWeight: 700,
  },
  agentClass: {
    color: '#8b8fa3',
    fontSize: 12,
    marginTop: 2,
  },
  agentArrow: {
    color: '#6c5ce7',
    fontSize: 16,
  },
};
