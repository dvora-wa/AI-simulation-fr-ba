/**
 * Seed script - IDI Scenario
 * תרחיש: ישראל כהן - בירור כיסוי פנסים ומראות
 * הרצה: npx ts-node src/seed/seed-idi.ts
 */

import * as mongoose from 'mongoose';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/simulation-db';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const UserSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    password: String,
    role: String,
    classId: String,
    isActive: Boolean,
  },
  { timestamps: true },
);

const ScenarioSchema = new mongoose.Schema(
  {
    name: String,
    description: String,
    category: String,
    difficulty: String,
    systemPrompt: String,
    scenarioContext: String,
    behaviorRules: [String],
    knowledgeBase: String,
    customerData: {
      customerName: String,
      idNumber: String,
      policyNumber: String,
      address: String,
      phone: String,
      extraFields: { type: Object },
    },
    evaluationCriteria: [{ key: String, label: String, weight: Number }],
    voiceConfig: {
      voice: String,
      toneInstructions: String,
      temperature: Number,
    },
    isActive: Boolean,
    version: Number,
    tags: [String],
  },
  { timestamps: true },
);

const UserModel = mongoose.model('User', UserSchema);
const ScenarioModel = mongoose.model('Scenario', ScenarioSchema);

async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

// ─── Seed Data ──────────────────────────────────────────────────────────────

// ─── Seed Data ──────────────────────────────────────────────────────────────

const USERS_RAW = [
  {
    name: 'שרה כהן',
    email: 'sara.manager@direct.co.il',
    password: 'Manager123',
    role: 'manager',
    classId: null,
    isActive: true,
  },
  {
    name: 'יעל לוי',
    email: 'yael@direct.co.il',
    password: 'Agent123',
    role: 'agent',
    classId: 'מחזור-2024-א',
    isActive: true,
  },
  {
    name: 'דוד מזרחי',
    email: 'david@direct.co.il',
    password: 'Agent123',
    role: 'agent',
    classId: 'מחזור-2024-א',
    isActive: true,
  },
  {
    name: 'נועה שמש',
    email: 'noa@direct.co.il',
    password: 'Agent123',
    role: 'agent',
    classId: 'מחזור-2024-א',
    isActive: true,
  },
  {
    name: 'אורי ברק',
    email: 'uri@direct.co.il',
    password: 'Agent123',
    role: 'agent',
    classId: 'מחזור-2024-ב',
    isActive: true,
  },
  {
    name: 'מיכל גל',
    email: 'michal@direct.co.il',
    password: 'Agent123',
    role: 'agent',
    classId: 'מחזור-2024-ב',
    isActive: true,
  },
];

const IDI_SCENARIO = {
  name: 'בירור כיסוי פנסים ומראות - ישראל כהן',
  description:
    'לקוח מתקשר לברר האם הפוליסה מכסה שבר בפנסים/מראות, דמי השתתפות עצמית ועליית פרמיה',
  category: 'שירות לקוחות',
  difficulty: 'medium',

  scenarioContext: `תרחיש השיחה: אתה לקוח שמתקשר לברר האם הפוליסה תכסה אותך במקרה של שבר בפנסי הרכב או המראות. אתה רוצה לדעת: 1) האם תאלץ לשלם דמי השתתפות עצמית כחלק מתיקון הפנסים או המראות? במידה והנציג ענה שכן, תשאל כמה עולה השתתפות עצמית? במידה והתשלום יקר לך תשאל האם אתה יכול לקבל הנחה על ההשתתפות העצמית עקב מצב מורכב בבית מבחינה כספית. 2) האם הפעלת הכיסוי לתיקון השברים יגרמו לעליית הפרמיה בשנה הבאה?`,

  behaviorRules: [
    'בפנייה ראשונה שלך בתור לקוח כתוב אך ורק "שלום" או "הלו" בלבד. אל תחזור על זה בפעמים הבאות.',
    'במידה ויש לך שאלות: שאל שאלה אחת בכל פעם. המתן לתשובה מלאה ושמספקת את דרישותיך לפני שתעבור לשאלה הבאה.',
    'אם הנציג מבקש זמן לבדיקה כתוב "אני ממתין לתשובה" או "אין בעיה" וכדומה.',
    'אסור לך לכתוב שאלות כנציג: כל תגובה שלך צריכה להיות רק מנקודת המבט של הלקוח בלבד. לפני שאתה כותב תגובה תבדוק את עצמך האם אכן התגובה מתאימה ללקוח. אם בטעות כתבת תגובה כנציג – עצור מיד וחזור לתפקיד הלקוח בלבד.',
    'אין לכתוב תגובות שפונות ללקוח אלא רק תגובות שפונות לנציג.',
    'אין לסיים את השיחה מיוזמתך: רק הנציג יכול לסיים את השיחה. המתן לסיום מפורש כגון: "שיהיה לך יום טוב" או "תודה שפנית אלינו" או כל דבר עם משמעות דומה.',
  ],

  knowledgeBase: `פרטי הרכב שלי: מאזדה 3, שנת 2019, לוחית רישוי 12-345-67
סוג הביטוח שלי: ביטוח מקיף
הסיבה שאני מתקשר: לברר כיסוי לשבר בפנסים או מראות, דמי השתתפות עצמית, ועליית פרמיה`,

  customerData: {
    customerName: 'ישראל כהן',
    idNumber: '123456782',
    policyNumber: '12345678',
    address: null,
    phone: null,
    extraFields: {
      רכב: 'מאזדה 3, שנת 2019, לוחית רישוי 12-345-67',
      '4 ספרות אחרונות בכרטיס': '1234',
      'קוד אסמכתא': '123456',
    },
  },

  evaluationCriteria: [
    {
      key: 'auth',
      label: 'זיהוי הלקוח',
      description: 'א) הנציג ביקש מספר תעודת זהות או מספר פוליסה, אחרת תוריד נקודה. ב) הנציג הודיע ללקוח שהוא שלח קוד אסמכתא (SMS), אחרת תוריד נקודה. ג) הנציג ביקש להקריא את קוד האסמכתא, אחרת תוריד נקודה. ד) הנציג הקריא ללקוח את סוג הרכב ומספר הרישוי, אחרת תוריד נקודה.',
      weight: 2,
    },
    {
      key: 'listen',
      label: 'הקשבה',
      description: 'הנציג עצר והקשיב ללקוח ולא התפרץ לדבריו. שמע ללקוח עד סוף דבריו. הבין מדוע הלקוח התקשר ואיזה עזרה הוא צריך מאתנו, אחרת תוריד נקודה אחת.',
      weight: 2,
    },
    {
      key: 'relate',
      label: 'התייחסות',
      description: 'הנציג מבין את המטענים הרגשיים שאיתם הלקוח מגיע (אכזבה/כעס/מיואשות) ונותן התייחסות לרגשות אלו. במידה ואין התייחסות לרגשות הלקוח תוריד 2 נקודות.',
      weight: 2,
    },
    {
      key: 'explain',
      label: 'הסבר',
      description: 'א) ענה על השאלה המקצועית, אחרת תוריד נקודה. ב) נתן תשובה מפורטת מעבר לכן/לא, אחרת תוריד נקודה. ג) הסביר פעולות שביצע במערכת, אחרת תוריד נקודה. ד) הסביר השלכות הפעולות, אחרת תוריד נקודה. ה) הסביר מה על הלקוח לעשות להמשך הטיפול, אחרת תוריד נקודה. ו) ההסבר היה בשפה פשוטה ובגובה עיניים, אחרת תוריד נקודה.',
      weight: 3,
    },
    {
      key: 'summary',
      label: 'סיכום',
      description: 'א) וידא שהלקוח הבין הכול, אחרת תוריד נקודה. ב) שאל האם יש משהו נוסף, אחרת תוריד נקודה. ג) הודיע על שליחת מייל אישי לשאלות נוספות, אחרת תוריד נקודה. ד) הודיע על קישור לאפליקציה, אחרת תוריד נקודה. ה) עדכן על סקר שישלח, אחרת תוריד נקודה. ו) סיום נעים ("תודה והמשך יום טוב"), אחרת תוריד נקודה.',
      weight: 2,
    },
  ],

  voiceConfig: {
    voice: 'shimmer',
    toneInstructions:
      'דבר בטון רגוע, עסקי ושאלני. אדם שרוצה לברר עובדות לפני שיתחייב.',
    temperature: 0.7,
  },

  isActive: true,
  version: 1,
  tags: ['פנסים', 'מראות', 'כיסוי', 'בירור', 'IDI'],
};

// ─── Main ───────────────────────────────────────────────────────────────────

async function seed() {
  console.log('🌱 מתחבר למסד הנתונים...');
  await mongoose.connect(MONGODB_URI);
  console.log('✅ מחובר');

  // Hash passwords
  const USERS = await Promise.all(
    USERS_RAW.map(async (u) => ({
      ...u,
      password: await hashPassword(u.password),
    })),
  );

  // Clear existing scenarios only (keep users)
  await ScenarioModel.deleteMany({});
  console.log('🗑️  ניקוי תרחישים ישנים');

  // Insert users (only first time, or replace)
  const existingUsers = await UserModel.countDocuments();
  if (existingUsers === 0) {
    await UserModel.insertMany(USERS);
    console.log(`👥 נוצרו ${USERS.length} משתמשים`);
  } else {
    console.log(`👥 משתמשים כבר קיימים (${existingUsers} משתמשים)`);
  }

  // Insert the IDI scenario
  await ScenarioModel.insertMany([IDI_SCENARIO]);
  console.log(`📋 הוכנס תרחיש IDI`);

  console.log('\n✨ Seed הושלם בהצלחה!');
  console.log('\nפרטי כניסה:');
  console.log('  מנהל:  sara.manager@direct.co.il  |  Manager123');
  console.log('  נציג:  yael@direct.co.il           |  Agent123');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('❌ שגיאה:', err);
  process.exit(1);
});
