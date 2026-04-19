import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getScenarios, createScenario, updateScenario, deleteScenario } from '../api/scenarios';
import { getAgents } from '../api/users';
import { getOverview, getAgentStats, getClassStats } from '../api/analytics';
import { getSettings, updateSettings, type AppSettings } from '../api/settings';
import api from '../api/axios';
import type { Scenario, User } from '../types';

// ─── טיפוסים פנימיים ─────────────────────────────────────────────────────────
type Tab = 'scenarios' | 'reports' | 'settings';

interface ScenarioForm {
  name: string;
  description: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  systemPrompt: string;
  scenarioContext: string;
  behaviorRulesText: string;   // שורה אחת = כלל אחד
  knowledgeBase: string;
  customerName: string;
  idNumber: string;
  policyNumber: string;
  address: string;
  phone: string;
  voice: string;
  toneInstructions: string;
}

const DEFAULT_SYSTEM_PROMPT = `אתה משחק תפקיד של לקוח של חברת ביטוח ישיר.
עליך לדבר בעברית בצורה טבעית לחלוטין - כמו בשיחה אמיתית.
אתה לא רובוט ואתה לא מייעץ - אתה לקוח עם בעיה שצריכה פתרון.

כללים חשובים:
• אתה מגיב רק כלקוח - לא כעוזר AI
• אתה יודע רק את המידע שמופיע בתסריט
• אם נציג מבקש פרטים שיש לך - תן אותם
• אל תנפח את השיחה - אמור רק מה שרלוונטי`;

const EMPTY_FORM: ScenarioForm = {
  name: '', description: '', category: 'כללי', difficulty: 'medium',
  systemPrompt: DEFAULT_SYSTEM_PROMPT, scenarioContext: '',
  behaviorRulesText: '', knowledgeBase: '',
  customerName: '', idNumber: '', policyNumber: '',
  address: '', phone: '', voice: 'alloy',
  toneInstructions: 'דבר בעברית בצורה טבעית.',
};

function scenarioToForm(s: Scenario): ScenarioForm {
  return {
    name: s.name, description: s.description ?? '',
    category: s.category ?? 'כללי', difficulty: s.difficulty,
    systemPrompt: s.systemPrompt, scenarioContext: s.scenarioContext,
    behaviorRulesText: (s.behaviorRules ?? []).join('\n'),
    knowledgeBase: s.knowledgeBase ?? '',
    customerName: s.customerData?.customerName ?? '',
    idNumber: s.customerData?.idNumber ?? '',
    policyNumber: s.customerData?.policyNumber ?? '',
    address: s.customerData?.address ?? '',
    phone: s.customerData?.phone ?? '',
    voice: s.voiceConfig?.voice ?? 'alloy',
    toneInstructions: s.voiceConfig?.toneInstructions ?? '',
  };
}

function formToPayload(f: ScenarioForm): Partial<Scenario> {
  return {
    name: f.name, description: f.description,
    category: f.category, difficulty: f.difficulty,
    systemPrompt: f.systemPrompt, scenarioContext: f.scenarioContext,
    behaviorRules: f.behaviorRulesText.split('\n').map(r => r.trim()).filter(Boolean),
    knowledgeBase: f.knowledgeBase,
    customerData: {
      customerName: f.customerName, idNumber: f.idNumber,
      policyNumber: f.policyNumber, address: f.address, phone: f.phone,
    },
    voiceConfig: { voice: f.voice as Scenario['voiceConfig']['voice'], toneInstructions: f.toneInstructions, temperature: 0.8 },
  };
}

const DIFFICULTY_LABEL: Record<string, string> = { easy: 'קל', medium: 'בינוני', hard: 'קשה' };
const DIFFICULTY_COLOR: Record<string, string> = { easy: '#00b894', medium: '#fdcb6e', hard: '#d63031' };

// ─── Component ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('scenarios');

  // ── אימות מנהל ──
  const [authed, setAuthed] = useState(() => sessionStorage.getItem('dashboardAuthed') === '1');
  const [loginPwd, setLoginPwd] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async () => {
    setLoginLoading(true);
    setLoginError('');
    try {
      await api.post('/auth/dashboard', { password: loginPwd });
      sessionStorage.setItem('dashboardAuthed', '1');
      setAuthed(true);
    } catch {
      setLoginError('סיסמה שגויה, נסה שוב');
    } finally {
      setLoginLoading(false);
    }
  };

  if (!authed) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f1117', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Heebo, sans-serif', direction: 'rtl' }}>
        <div style={{ background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 16, padding: '40px 48px', width: 340, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <h2 style={{ color: '#e4e6ef', fontSize: 22, fontWeight: 900, margin: 0, textAlign: 'center' }}>🔒 דשבורד מנהל</h2>
          <p style={{ color: '#8b8fa3', fontSize: 14, margin: 0, textAlign: 'center' }}>הכנס סיסמת מנהל להמשך</p>
          <input
            type="password"
            style={{ background: '#0f1117', border: '1px solid #2e3344', borderRadius: 8, color: '#e4e6ef', fontSize: 15, padding: '10px 14px', outline: 'none' }}
            placeholder="סיסמה"
            value={loginPwd}
            onChange={e => setLoginPwd(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            autoFocus
          />
          {loginError && <p style={{ color: '#d63031', fontSize: 13, margin: 0, textAlign: 'center' }}>{loginError}</p>}
          <button
            style={{ background: 'linear-gradient(135deg,#6c5ce7,#a29bfe)', border: 'none', borderRadius: 8, color: 'white', cursor: 'pointer', fontSize: 15, fontWeight: 700, padding: '12px', opacity: loginLoading ? 0.7 : 1 }}
            onClick={handleLogin}
            disabled={loginLoading}
          >
            {loginLoading ? '⏳ מאמת...' : 'כניסה'}
          </button>
          <button style={{ background: 'transparent', border: 'none', color: '#8b8fa3', cursor: 'pointer', fontSize: 13 }} onClick={() => navigate('/')}>
            ← חזור לדף הבית
          </button>
        </div>
      </div>
    );
  }

  // ── תסריטים ──
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ScenarioForm>(EMPTY_FORM);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // ── הגדרות ──
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // ── דוחות ──
  const [overview, setOverview] = useState<any>(null);
  const [agents, setAgents] = useState<User[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [agentStats, setAgentStats] = useState<any>(null);
  const [agentStatsLoading, setAgentStatsLoading] = useState(false);
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [classStats, setClassStats] = useState<any>(null);
  const [classLoading, setClassLoading] = useState(false);
  const [reportsLoading, setReportsLoading] = useState(true);

  // ─── טעינת תסריטים ──────────────────────────────────────────────────────
  useEffect(() => {
    getScenarios()
      .then(setScenarios)
      .finally(() => setScenariosLoading(false));
  }, []);

  // ─── טעינת הגדרות ────────────────────────────────────────────────────────
  useEffect(() => {
    if (tab !== 'settings') return;
    setSettingsLoading(true);
    getSettings()
      .then(setAppSettings)
      .finally(() => setSettingsLoading(false));
  }, [tab]);

  // ─── טעינת דוחות ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (tab !== 'reports') return;
    const load = async () => {
      try {
        const [ov, agentList] = await Promise.all([getOverview(), getAgents()]);
        setOverview(ov);
        setAgents(agentList);
        const uniqueClasses = [...new Set(agentList.map((a: User) => a.classId).filter(Boolean))] as string[];
        setClasses(uniqueClasses);
        if (uniqueClasses.length > 0) setSelectedClass(uniqueClasses[0]);
      } finally {
        setReportsLoading(false);
      }
    };
    load();
  }, [tab]);

  // ─── טעינת סטטיסטיקות נציג ───────────────────────────────────────────────
  useEffect(() => {
    if (!selectedAgentId) return;
    setAgentStatsLoading(true);
    getAgentStats(selectedAgentId)
      .then(setAgentStats)
      .finally(() => setAgentStatsLoading(false));
  }, [selectedAgentId]);

  // ─── טעינת סטטיסטיקות כיתה ───────────────────────────────────────────────
  useEffect(() => {
    if (!selectedClass) return;
    setClassLoading(true);
    getClassStats(selectedClass)
      .then(setClassStats)
      .finally(() => setClassLoading(false));
  }, [selectedClass]);

  // ─── שמור הגדרות ─────────────────────────────────────────────────────────
  const handleSaveSettings = async () => {
    if (!appSettings) return;
    setSettingsLoading(true);
    try {
      const updated = await updateSettings(appSettings);
      setAppSettings(updated);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } finally {
      setSettingsLoading(false);
    }
  };

  // ─── פתח טופס עריכה ─────────────────────────────────────────────────────
  const openEdit = (scenario: Scenario) => {
    setEditingId(scenario._id);
    setForm(scenarioToForm(scenario));
    setFormError(null);
    setShowForm(true);
  };

  // ─── פתח טופס יצירה ─────────────────────────────────────────────────────
  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  };

  // ─── שמור תסריט (יצירה / עדכון) ─────────────────────────────────────────
  const handleSave = async () => {
    if (!form.name.trim() || !form.scenarioContext.trim() || !form.customerName.trim()) {
      setFormError('שם, תיאור תסריט ושם לקוח הם שדות חובה');
      return;
    }
    setFormLoading(true);
    setFormError(null);
    try {
      const payload = formToPayload(form);
      if (editingId) {
        const updated = await updateScenario(editingId, payload);
        setScenarios(prev => prev.map(s => s._id === editingId ? updated : s));
      } else {
        const created = await createScenario(payload);
        setScenarios(prev => [created, ...prev]);
      }
      setShowForm(false);
    } catch {
      setFormError('שגיאה בשמירה — נסה שוב');
    } finally {
      setFormLoading(false);
    }
  };

  // ─── מחק תסריט ───────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    try {
      await deleteScenario(id);
      setScenarios(prev => prev.filter(s => s._id !== id));
    } catch {
      // שגיאת מחיקה — לא עושים כלום
    } finally {
      setDeleteConfirm(null);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div style={styles.page}>

      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <div style={styles.header}>
        <div style={styles.headerRight}>
          <button style={styles.backBtn} onClick={() => navigate('/')}>→ יציאה</button>
          <h1 style={styles.headerTitle}>📊 דאשבורד מנהל</h1>
        </div>
        <div style={styles.tabs}>
          <button style={{ ...styles.tab, ...(tab === 'scenarios' ? styles.tabActive : {}) }}
            onClick={() => setTab('scenarios')}>📋 ניהול תסריטים</button>
          <button style={{ ...styles.tab, ...(tab === 'reports' ? styles.tabActive : {}) }}
            onClick={() => setTab('reports')}>📈 דוחות</button>
          <button style={{ ...styles.tab, ...(tab === 'settings' ? styles.tabActive : {}) }}
            onClick={() => setTab('settings')}>⚙️ הגדרות</button>
        </div>
      </div>

      <div style={styles.body}>

        {/* ════════════════════════════════════════════════════════════════
            TAB 1: ניהול תסריטים
        ════════════════════════════════════════════════════════════════ */}
        {tab === 'scenarios' && (
          <div>
            <div style={styles.sectionHeader}>
              <h2 style={styles.sectionTitle}>תסריטים קיימים ({scenarios.length})</h2>
              <button style={styles.addBtn} onClick={openCreate}>+ תסריט חדש</button>
            </div>

            {scenariosLoading && <p style={styles.muted}>⏳ טוען...</p>}

            <div style={styles.scenarioGrid}>
              {scenarios.map(s => (
                <div key={s._id} style={styles.scenarioCard}>
                  <div style={styles.cardTop}>
                    <span style={{ ...styles.diffBadge, color: DIFFICULTY_COLOR[s.difficulty], background: DIFFICULTY_COLOR[s.difficulty] + '22', border: `1px solid ${DIFFICULTY_COLOR[s.difficulty]}44` }}>
                      {DIFFICULTY_LABEL[s.difficulty]}
                    </span>
                    <span style={styles.categoryTag}>{s.category}</span>
                    <span style={{ ...styles.activeBadge, color: s.isActive ? '#00b894' : '#d63031' }}>
                      {s.isActive ? '● פעיל' : '● כבוי'}
                    </span>
                  </div>
                  <p style={styles.cardName}>{s.name}</p>
                  <p style={styles.cardDesc}>{s.description}</p>
                  <div style={styles.cardActions}>
                    <button style={styles.editBtn} onClick={() => openEdit(s)}>✏️ ערוך</button>
                    <button style={styles.deleteBtn} onClick={() => setDeleteConfirm(s._id)}>🗑️ מחק</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2: דוחות
        ════════════════════════════════════════════════════════════════ */}
        {tab === 'reports' && (
          <div style={styles.reportsContainer}>
            {reportsLoading ? <p style={styles.muted}>⏳ טוען נתונים...</p> : (
              <>
                {/* סיכום כללי */}
                {overview && (
                  <div style={styles.overviewRow}>
                    <div style={styles.statCard}>
                      <p style={styles.statNum}>{overview.totalCompletedSessions}</p>
                      <p style={styles.statLabel}>שיחות הושלמו</p>
                    </div>
                    <div style={styles.statCard}>
                      <p style={styles.statNum}>{overview.overallAvgScore}</p>
                      <p style={styles.statLabel}>ציון ממוצע כללי</p>
                    </div>
                    <div style={styles.statCard}>
                      <p style={styles.statNum}>{overview.totalFeedbackGenerated}</p>
                      <p style={styles.statLabel}>פידבקים נוצרו</p>
                    </div>
                  </div>
                )}

                <div style={styles.reportsGrid}>
                  {/* ── נציג בודד ── */}
                  <div style={styles.reportSection}>
                    <h2 style={styles.sectionTitle}>נציג בודד</h2>
                    <select style={styles.select}
                      value={selectedAgentId}
                      onChange={e => setSelectedAgentId(e.target.value)}>
                      <option value="">— בחר נציג —</option>
                      {agents.map(a => (
                        <option key={a._id} value={a._id}>{a.name} {a.classId ? `(${a.classId})` : ''}</option>
                      ))}
                    </select>

                    {agentStatsLoading && <p style={styles.muted}>⏳ טוען...</p>}

                    {agentStats && !agentStatsLoading && (
                      <div style={styles.agentStatsBox}>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>שיחות שהושלמו</span>
                          <span style={styles.agentStatVal}>{agentStats.totalSessions}</span>
                        </div>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>ציון ממוצע</span>
                          <span style={{ ...styles.agentStatVal, color: agentStats.avgScore >= 70 ? '#00b894' : '#d63031' }}>
                            {agentStats.avgScore}
                          </span>
                        </div>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>אחוז מעבר</span>
                          <span style={styles.agentStatVal}>{agentStats.passRate}%</span>
                        </div>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>זמן ממוצע לשיחה</span>
                          <span style={styles.agentStatVal}>{Math.floor(agentStats.avgDuration / 60)}:{String(agentStats.avgDuration % 60).padStart(2, '0')} דק'</span>
                        </div>
                        {agentStats.weakAreas?.length > 0 && (
                          <div style={{ marginTop: 12 }}>
                            <p style={styles.weakTitle}>אזורים חלשים:</p>
                            <div style={styles.weakList}>
                              {agentStats.weakAreas.map((w: any) => (
                                <span key={w._id} style={styles.weakTag}>{w._id} ({w.count}×)</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── כיתה ── */}
                  <div style={styles.reportSection}>
                    <h2 style={styles.sectionTitle}>מצב הכיתה</h2>
                    <select style={styles.select}
                      value={selectedClass}
                      onChange={e => setSelectedClass(e.target.value)}>
                      <option value="">— בחר מחזור —</option>
                      {classes.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>

                    {classLoading && <p style={styles.muted}>⏳ טוען...</p>}

                    {classStats && !classLoading && (
                      <div style={styles.agentStatsBox}>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>נציגים</span>
                          <span style={styles.agentStatVal}>{classStats.totalAgents}</span>
                        </div>
                        <div style={styles.agentStatRow}>
                          <span style={styles.agentStatLabel}>ציון ממוצע כיתה</span>
                          <span style={{ ...styles.agentStatVal, color: classStats.classAvgScore >= 70 ? '#00b894' : '#d63031' }}>
                            {classStats.classAvgScore}
                          </span>
                        </div>

                        {classStats.agents?.length > 0 && (
                          <div style={{ marginTop: 16 }}>
                            <p style={styles.weakTitle}>דירוג נציגים:</p>
                            {classStats.agents.map((a: any, i: number) => (
                              <div key={a._id} style={styles.agentRow}>
                                <span style={styles.agentRank}>#{i + 1}</span>
                                <span style={styles.agentRowName}>{a.agentName}</span>
                                <span style={{ ...styles.agentRowScore, color: (a.avgScore ?? 0) >= 70 ? '#00b894' : '#d63031' }}>
                                  {Math.round(a.avgScore ?? 0)}
                                </span>
                                <span style={styles.agentRowSessions}>{a.totalSessions} שיחות</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {classStats.topWeakAreas?.length > 0 && (
                          <div style={{ marginTop: 16 }}>
                            <p style={styles.weakTitle}>אזורים חלשים בכיתה:</p>
                            <div style={styles.weakList}>
                              {classStats.topWeakAreas.map((w: any) => (
                                <span key={w.area} style={styles.weakTag}>{w.area} ({w.count}×)</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 3: הגדרות מערכת
        ════════════════════════════════════════════════════════════════ */}
        {tab === 'settings' && (
          <div style={{ maxWidth: 560 }}>
            <h2 style={styles.sectionTitle}>⚙️ הגדרות מערכת</h2>
            {settingsLoading && !appSettings && <p style={styles.muted}>⏳ טוען...</p>}
            {appSettings && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 20 }}>

                <div style={styles.settingsCard}>
                  <p style={styles.settingsGroupTitle}>מודלים</p>
                  <Field label="מודל שיחה קולית (Realtime)">
                    <select style={styles.input} value={appSettings.realtimeModel}
                      onChange={e => setAppSettings(s => s && ({ ...s, realtimeModel: e.target.value }))}>
                      <option value="gpt-4o-realtime-preview">gpt-4o-realtime-preview (מלא)</option>
                      <option value="gpt-4o-mini-realtime-preview">gpt-4o-mini-realtime-preview (מהיר וזול)</option>
                    </select>
                  </Field>
                  <Field label="מודל פידבק">
                    <select style={styles.input} value={appSettings.feedbackModel}
                      onChange={e => setAppSettings(s => s && ({ ...s, feedbackModel: e.target.value }))}>
                      <option value="gpt-4o">gpt-4o (מדויק)</option>
                      <option value="gpt-4o-mini">gpt-4o-mini (מהיר וזול)</option>
                      <option value="gpt-4-turbo">gpt-4-turbo</option>
                    </select>
                  </Field>
                  <Field label="מודל תרחיש אדפטיבי">
                    <select style={styles.input} value={appSettings.adaptiveScenarioModel}
                      onChange={e => setAppSettings(s => s && ({ ...s, adaptiveScenarioModel: e.target.value }))}>
                      <option value="gpt-4o">gpt-4o (מדויק)</option>
                      <option value="gpt-4o-mini">gpt-4o-mini (מהיר וזול)</option>
                      <option value="gpt-4-turbo">gpt-4-turbo</option>
                    </select>
                  </Field>
                </div>

                <div style={styles.settingsCard}>
                  <p style={styles.settingsGroupTitle}>סף מעבר</p>
                  <Field label={`ציון מינימלי למעבר: ${appSettings.passingScore}`}>
                    <input type="range" min={50} max={90} step={5}
                      value={appSettings.passingScore}
                      onChange={e => setAppSettings(s => s && ({ ...s, passingScore: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: '#6c5ce7' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8b8fa3', fontSize: 11 }}>
                      <span>50</span><span>70 (ברירת מחדל)</span><span>90</span>
                    </div>
                  </Field>
                </div>

                <div style={styles.settingsCard}>
                  <p style={styles.settingsGroupTitle}>זיהוי דיבור (VAD)</p>
                  <Field label={`רגישות זיהוי דיבור: ${appSettings.vadThreshold}`}>
                    <input type="range" min={0.3} max={0.9} step={0.1}
                      value={appSettings.vadThreshold}
                      onChange={e => setAppSettings(s => s && ({ ...s, vadThreshold: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: '#6c5ce7' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8b8fa3', fontSize: 11 }}>
                      <span>0.3 (רגיש)</span><span>0.5 (ברירת מחדל)</span><span>0.9 (עמיד)</span>
                    </div>
                  </Field>
                  <Field label={`שתיקה לפני תגובה: ${appSettings.silenceDurationMs}ms`}>
                    <input type="range" min={500} max={3000} step={100}
                      value={appSettings.silenceDurationMs}
                      onChange={e => setAppSettings(s => s && ({ ...s, silenceDurationMs: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: '#6c5ce7' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8b8fa3', fontSize: 11 }}>
                      <span>500ms</span><span>1200ms (ברירת מחדל)</span><span>3000ms</span>
                    </div>
                  </Field>
                </div>

                <div style={styles.settingsCard}>
                  <p style={styles.settingsGroupTitle}>פרומפט הפידבק</p>
                  <p style={{ color: '#8b8fa3', fontSize: 12, margin: '0 0 8px' }}>
                    משתנים זמינים: <code style={{ background: '#2e3344', padding: '1px 4px', borderRadius: 3 }}>{'{scenarioName}'}</code> <code style={{ background: '#2e3344', padding: '1px 4px', borderRadius: 3 }}>{'{criteriaList}'}</code> <code style={{ background: '#2e3344', padding: '1px 4px', borderRadius: 3 }}>{'{transcript}'}</code>
                  </p>
                  <textarea
                    value={appSettings.feedbackPromptTemplate ?? ''}
                    onChange={e => setAppSettings(s => s && ({ ...s, feedbackPromptTemplate: e.target.value }))}
                    rows={12}
                    style={{ ...styles.input, fontFamily: 'monospace', fontSize: 12, resize: 'vertical', lineHeight: 1.5 }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button style={styles.saveBtn} onClick={handleSaveSettings} disabled={settingsLoading}>
                    {settingsLoading ? '⏳ שומר...' : '💾 שמור הגדרות'}
                  </button>
                  {settingsSaved && <span style={{ color: '#00b894', fontSize: 14 }}>✓ נשמר בהצלחה</span>}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════
          MODAL: טופס תסריט
      ════════════════════════════════════════════════════════════════ */}
      {showForm && (
        <div style={styles.overlay} onClick={() => setShowForm(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>{editingId ? '✏️ עריכת תסריט' : '+ תסריט חדש'}</h2>
              <button style={styles.closeBtn} onClick={() => setShowForm(false)}>✕</button>
            </div>

            <div style={styles.modalBody}>
              <Field label="שם התסריט *">
                <input style={styles.input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="לדוגמה: לקוח כועס על תביעה" />
              </Field>
              <Field label="תיאור קצר">
                <input style={styles.input} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </Field>
              <div style={styles.row}>
                <Field label="קטגוריה">
                  <input style={styles.input} value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} />
                </Field>
                <Field label="רמת קושי">
                  <select style={styles.input} value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value as ScenarioForm['difficulty'] }))}>
                    <option value="easy">קל</option>
                    <option value="medium">בינוני</option>
                    <option value="hard">קשה</option>
                  </select>
                </Field>
              </div>

              <Field label="תיאור התסריט — מי הלקוח ומה הבעיה *">
                <textarea style={{ ...styles.input, ...styles.textarea }} value={form.scenarioContext} onChange={e => setForm(f => ({ ...f, scenarioContext: e.target.value }))} placeholder="אתה ישראל ישראלי. לפני שבועיים..." rows={4} />
              </Field>
              <Field label="כללי התנהגות (שורה = כלל אחד)">
                <textarea style={{ ...styles.input, ...styles.textarea }} value={form.behaviorRulesText} onChange={e => setForm(f => ({ ...f, behaviorRulesText: e.target.value }))} placeholder={'אם הנציג מתנצל → ירגע\nאם הנציג מסרב → הסלם'} rows={4} />
              </Field>
              <Field label="מאגר ידע (פרטי פוליסה, מידע שה-AI יודע)">
                <textarea style={{ ...styles.input, ...styles.textarea }} value={form.knowledgeBase} onChange={e => setForm(f => ({ ...f, knowledgeBase: e.target.value }))} rows={3} />
              </Field>

              <p style={styles.fieldGroupTitle}>נתוני לקוח</p>
              <div style={styles.row}>
                <Field label="שם לקוח *">
                  <input style={styles.input} value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} />
                </Field>
                <Field label="ת.ז.">
                  <input style={styles.input} value={form.idNumber} onChange={e => setForm(f => ({ ...f, idNumber: e.target.value }))} />
                </Field>
              </div>
              <div style={styles.row}>
                <Field label="מספר פוליסה">
                  <input style={styles.input} value={form.policyNumber} onChange={e => setForm(f => ({ ...f, policyNumber: e.target.value }))} />
                </Field>
                <Field label="טלפון">
                  <input style={styles.input} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                </Field>
              </div>

              <p style={styles.fieldGroupTitle}>הגדרות קול</p>
              <div style={styles.row}>
                <Field label="קול">
                  <select style={styles.input} value={form.voice} onChange={e => setForm(f => ({ ...f, voice: e.target.value }))}>
                    {['alloy','echo','shimmer','ash','coral','sage','verse','ballad'].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </Field>
                <Field label="הוראות טון">
                  <input style={styles.input} value={form.toneInstructions} onChange={e => setForm(f => ({ ...f, toneInstructions: e.target.value }))} placeholder="דבר בטון מתוסכל..." />
                </Field>
              </div>

              {formError && <p style={styles.formError}>{formError}</p>}
            </div>

            <div style={styles.modalFooter}>
              <button style={styles.cancelBtn} onClick={() => setShowForm(false)}>ביטול</button>
              <button style={styles.saveBtn} onClick={handleSave} disabled={formLoading}>
                {formLoading ? '⏳ שומר...' : editingId ? '💾 שמור שינויים' : '✅ צור תסריט'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          אישור מחיקה
      ════════════════════════════════════════════════════════════════ */}
      {deleteConfirm && (
        <div style={styles.overlay} onClick={() => setDeleteConfirm(null)}>
          <div style={{ ...styles.modal, maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <p style={styles.deleteMsg}>בטוח למחוק את התסריט?</p>
            <p style={styles.deleteSubMsg}>פעולה זו לא ניתנת לביטול</p>
            <div style={styles.modalFooter}>
              <button style={styles.cancelBtn} onClick={() => setDeleteConfirm(null)}>ביטול</button>
              <button style={{ ...styles.saveBtn, background: '#d63031' }} onClick={() => handleDelete(deleteConfirm)}>🗑️ מחק</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── קומפוננטה קטנה לשדה עם תווית ────────────────────────────────────────────
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
      <label style={{ color: '#8b8fa3', fontSize: 12, fontWeight: 600 }}>{label}</label>
      {children}
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', background: '#0f1117', fontFamily: 'Heebo, sans-serif', direction: 'rtl' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 28px', borderBottom: '1px solid #2e3344', background: '#1a1d27', flexWrap: 'wrap', gap: 12 },
  headerRight: { display: 'flex', alignItems: 'center', gap: 16 },
  headerTitle: { color: '#e4e6ef', fontSize: 20, fontWeight: 900, margin: 0 },
  backBtn: { background: 'transparent', border: '1px solid #2e3344', borderRadius: 8, color: '#8b8fa3', cursor: 'pointer', fontSize: 13, padding: '6px 14px' },
  tabs: { display: 'flex', gap: 8 },
  tab: { background: 'transparent', border: '1px solid #2e3344', borderRadius: 8, color: '#8b8fa3', cursor: 'pointer', fontSize: 14, fontWeight: 600, padding: '8px 20px' },
  tabActive: { background: '#6c5ce7', border: '1px solid #6c5ce7', color: 'white' },
  body: { maxWidth: 1100, margin: '0 auto', padding: '28px 20px' },

  // ── תסריטים ──
  sectionHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  sectionTitle: { color: '#e4e6ef', fontSize: 17, fontWeight: 700, margin: 0 },
  addBtn: { background: 'linear-gradient(135deg,#6c5ce7,#a29bfe)', border: 'none', borderRadius: 8, color: 'white', cursor: 'pointer', fontSize: 14, fontWeight: 700, padding: '10px 20px' },
  muted: { color: '#8b8fa3', fontSize: 14 },
  scenarioGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px,1fr))', gap: 16 },
  scenarioCard: { background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 12, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 },
  cardTop: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  diffBadge: { fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20 },
  categoryTag: { color: '#8b8fa3', fontSize: 12 },
  activeBadge: { fontSize: 12, marginRight: 'auto' },
  cardName: { color: '#e4e6ef', fontSize: 15, fontWeight: 700, margin: 0 },
  cardDesc: { color: '#8b8fa3', fontSize: 13, margin: 0, lineHeight: 1.5 },
  cardActions: { display: 'flex', gap: 8, marginTop: 4 },
  editBtn: { background: 'rgba(108,92,231,0.15)', border: '1px solid rgba(108,92,231,0.3)', borderRadius: 6, color: '#a29bfe', cursor: 'pointer', fontSize: 13, padding: '6px 14px' },
  deleteBtn: { background: 'rgba(214,48,49,0.1)', border: '1px solid rgba(214,48,49,0.25)', borderRadius: 6, color: '#d63031', cursor: 'pointer', fontSize: 13, padding: '6px 14px' },

  // ── דוחות ──
  reportsContainer: { display: 'flex', flexDirection: 'column', gap: 24 },
  overviewRow: { display: 'flex', gap: 16, flexWrap: 'wrap' },
  statCard: { background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 12, flex: 1, minWidth: 140, padding: '20px 24px', textAlign: 'center' },
  statNum: { color: '#a29bfe', fontSize: 40, fontWeight: 900, margin: '0 0 4px' },
  statLabel: { color: '#8b8fa3', fontSize: 13, margin: 0 },
  reportsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 },
  reportSection: { background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 12, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 },
  select: { background: '#0f1117', border: '1px solid #2e3344', borderRadius: 8, color: '#e4e6ef', fontSize: 14, padding: '8px 12px', width: '100%', direction: 'rtl' },
  agentStatsBox: { background: '#0f1117', borderRadius: 8, border: '1px solid #2e3344', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 },
  agentStatRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  agentStatLabel: { color: '#8b8fa3', fontSize: 13 },
  agentStatVal: { color: '#e4e6ef', fontSize: 16, fontWeight: 700 },
  weakTitle: { color: '#8b8fa3', fontSize: 12, fontWeight: 700, margin: '0 0 6px', textTransform: 'uppercase' },
  weakList: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  weakTag: { background: 'rgba(214,48,49,0.12)', border: '1px solid rgba(214,48,49,0.3)', borderRadius: 20, color: '#d63031', fontSize: 12, padding: '3px 10px' },
  agentRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid #2e3344' },
  agentRank: { color: '#8b8fa3', fontSize: 13, width: 24 },
  agentRowName: { color: '#e4e6ef', fontSize: 14, fontWeight: 600, flex: 1 },
  agentRowScore: { fontSize: 16, fontWeight: 700, width: 40, textAlign: 'center' },
  agentRowSessions: { color: '#8b8fa3', fontSize: 12 },

  // ── Modal ──
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 },
  modal: { background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 16, display: 'flex', flexDirection: 'column', maxHeight: '90vh', maxWidth: 680, width: '100%' },
  modalHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #2e3344' },
  modalTitle: { color: '#e4e6ef', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn: { background: 'transparent', border: 'none', color: '#8b8fa3', cursor: 'pointer', fontSize: 18, padding: 4 },
  modalBody: { flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 },
  modalFooter: { display: 'flex', gap: 10, justifyContent: 'flex-end', padding: '16px 24px', borderTop: '1px solid #2e3344' },
  row: { display: 'flex', gap: 12 },
  input: { background: '#0f1117', border: '1px solid #2e3344', borderRadius: 8, color: '#e4e6ef', fontSize: 14, padding: '8px 12px', width: '100%', direction: 'rtl', fontFamily: 'Heebo, sans-serif' },
  textarea: { resize: 'vertical' },
  fieldGroupTitle: { color: '#6c5ce7', fontSize: 13, fontWeight: 700, margin: '4px 0 0', borderBottom: '1px solid #2e3344', paddingBottom: 6 },
  formError: { color: '#d63031', fontSize: 13, margin: 0 },
  cancelBtn: { background: 'transparent', border: '1px solid #2e3344', borderRadius: 8, color: '#8b8fa3', cursor: 'pointer', fontSize: 14, padding: '10px 20px' },
  saveBtn: { background: 'linear-gradient(135deg,#6c5ce7,#a29bfe)', border: 'none', borderRadius: 8, color: 'white', cursor: 'pointer', fontSize: 14, fontWeight: 700, padding: '10px 24px' },
  deleteMsg: { color: '#e4e6ef', fontSize: 16, fontWeight: 700, margin: '24px 24px 4px', textAlign: 'center' },
  deleteSubMsg: { color: '#8b8fa3', fontSize: 13, margin: '0 24px 16px', textAlign: 'center' },

  // ── הגדרות ──
  settingsCard: { background: '#1a1d27', border: '1px solid #2e3344', borderRadius: 12, padding: '20px 24px', display: 'flex', flexDirection: 'column' as const, gap: 16 },
  settingsGroupTitle: { color: '#6c5ce7', fontSize: 13, fontWeight: 700, margin: '0 0 4px', borderBottom: '1px solid #2e3344', paddingBottom: 6 },
};
