/**
 * Gentle nutrition and activity suggestions, mainly when body weight isn't dropping.
 * Never pushes calorie cuts or specific calorie targets: that is for a dietitian.
 */
import type { Body, Session } from '../types';
import { addDays, cycleOn, toDay } from './cycle';
import { trendOver, isCardio } from './body';
import { fmtNum } from './format';
import { weekendEffect } from './insights';

export interface Tip {
  id: string;
  icon: string;
  text: string;
}

export const PROTEIN_PER_KG = 1.6;

export type WeightStatus = 'unknown' | 'losing' | 'fast' | 'flat';

export function weightStatus(body: Body, today = toDay()): { status: WeightStatus; perWeek: number | null } {
  const recent = body.weights.filter((w) => w.date > addDays(today, -28));
  const t = trendOver(body.weights, 21);
  if (recent.length < 6 || t == null) return { status: 'unknown', perWeek: null };
  const perWeek = Math.round((t / 3) * 10) / 10;
  const kg = body.weights[body.weights.length - 1].kg;
  if (perWeek <= -(kg * 0.01)) return { status: 'fast', perWeek };
  if (t <= -0.3) return { status: 'losing', perWeek };
  return { status: 'flat', perWeek };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function recommendations(body: Body, sessions: Session[], today = toDay()): Tip[] {
  const tips: Tip[] = [];
  const { status, perWeek } = weightStatus(body, today);
  const from14 = addDays(today, -14);
  const kg = body.weights[body.weights.length - 1]?.kg;

  const intake14 = body.intake.filter((x) => x.date > from14);
  const kcalDays = intake14.filter((x) => x.kcal != null);
  const proteinDays = intake14.filter((x) => x.protein != null);
  const avgProtein = avg(proteinDays.map((x) => x.protein!));
  const avgKcal = avg(kcalDays.map((x) => x.kcal!));
  const loggedPerWeek = body.cardio.filter((c) => c.date > from14 && isCardio(c.type)).reduce((a, c) => a + c.minutes, 0) / 2;
  // the watch's exercise minutes (green ring), when imported, already include walks
  const watchPerWeek = (body.health.ex ?? []).filter((e) => e.date > from14).reduce((a, e) => a + e.min, 0) / 2;
  const cardioPerWeek = Math.max(loggedPerWeek, watchPerWeek);
  const strength14 = sessions.filter((s) => toDay(new Date(s.startedAt)) > from14).length;
  const cyc = cycleOn(body.periods, today, body.periodEnds);

  // Waist over ~4 weeks
  const ms = body.measurements.filter((m) => m.values.waist != null);
  const lastM = ms[ms.length - 1];
  const baseM = [...ms].reverse().find((m) => lastM && m.date <= addDays(lastM.date, -21));
  const waistChange = lastM && baseM ? Math.round((lastM.values.waist! - baseM.values.waist!) * 10) / 10 : null;

  const flat = status === 'flat';

  // Resting heart rate clearly above the personal baseline (and not explained by the cycle)
  const rhr = body.health.rhr;
  const recentRhr = rhr.filter((r) => r.date > addDays(today, -3)).map((r) => r.bpm);
  const baseRhr = rhr.filter((r) => r.date <= addDays(today, -3) && r.date > addDays(today, -31)).map((r) => r.bpm);
  if (recentRhr.length >= 2 && baseRhr.length >= 10 && !cyc?.protected && avg(recentRhr)! - avg(baseRhr)! >= 5) {
    tips.push({
      id: 'rhr',
      icon: '❤️',
      text: `הדופק במנוחה בימים האחרונים גבוה ב-${Math.round(avg(recentRhr)! - avg(baseRhr)!)} פעימות מהרגיל שלך. זה יכול להיות עייפות, מתח או התחלה של מחלה. כדאי להקשיב לגוף ולשקול אימון קל יותר או יום מנוחה.`,
    });
  }

  if (status === 'unknown') {
    tips.push({ id: 'more-data', icon: '⚖️', text: 'אחרי שבועיים-שלושה של שקילות (לא חייב כל יום, אבל כמה פעמים בשבוע) יופיעו כאן תובנות על המגמה.' });
  } else if (status === 'fast') {
    tips.push({
      id: 'fast',
      icon: '🌿',
      text: `המשקל יורד מהר (בערך ${fmtNum(Math.abs(perWeek!))} ק״ג בשבוע). כדי לשמור על השריר שבנית, כדאי לוודא שאת אוכלת מספיק ובמיוחד מספיק חלבון.`,
    });
  } else if (status === 'losing') {
    tips.push({ id: 'losing', icon: '🌿', text: `המגמה יורדת בקצב רגוע (בערך ${fmtNum(Math.abs(perWeek!))} ק״ג בשבוע). זה בדיוק הקצב שמאפשר לשמור על שריר, ממשיכים ככה!` });
  }

  if (flat && cyc?.protected) {
    tips.push({ id: 'water', icon: '💧', text: 'את בימים שלפני או בזמן המחזור, ואז הגוף אוגר מים. כדאי לחכות שבוע ולהסתכל שוב על הממוצע לפני שמסיקים מסקנות.' });
  }

  if (flat && waistChange != null && waistChange <= -0.5) {
    tips.push({ id: 'waist', icon: '📏', text: `המשקל יציב, אבל המותניים ירדו ${fmtNum(-waistChange)} ס״מ בחודש האחרון. זה סימן טוב לירידה בשומן ובנייה של שריר, והמשקל לא מספר את כל הסיפור.` });
  }

  if (kg && avgProtein != null && proteinDays.length >= 4 && avgProtein < kg * PROTEIN_PER_KG) {
    const target = Math.round((kg * PROTEIN_PER_KG) / 5) * 5;
    tips.push({
      id: 'protein',
      icon: '🥚',
      text: `חלבון: הממוצע שלך ${Math.round(avgProtein)} גרם ביום. למי שמתאמנת בכוח מומלץ בערך ${target} גרם (1.6 גרם לכל ק״ג). חלבון עוזר לשמור על שריר ומשביע. רעיונות: יוגורט חלבון, קוטג׳, ביצים, עוף, טונה, טופו או שייק חלבון.`,
    });
  }

  if (flat && kcalDays.length < 8) {
    tips.push({ id: 'log', icon: '📝', text: 'כדי לראות את התמונה המלאה, נסי לרשום את הקלוריות (וגם את הסופ״ש) ברוב הימים, אפילו בהערכה גסה.' });
  } else if (flat && avgKcal != null) {
    tips.push({
      id: 'kcal',
      icon: '🍽️',
      text: `הממוצע שלך ${Math.round(avgKcal)} קלוריות ביום והמשקל יציב, אז כנראה שזו בערך כמות האיזון שלך כרגע. אם תרצי יעד מותאם אישית ובריא, דיאטנית קלינית יכולה לעזור לבנות אותו.`,
    });
  }

  const we = weekendEffect(body, today);
  if (flat && we && we.weekend - we.weekday >= 400) {
    tips.push({
      id: 'weekend',
      icon: '🗓️',
      text: `בשישי–שבת את אוכלת בממוצע ${we.weekend - we.weekday} קלוריות יותר מבאמצע השבוע. זה טבעי לגמרי, ולפעמים זה בדיוק מה שמאזן את השבוע. אם תרצי לשנות משהו, סופ״ש הוא מקום טוב להתחיל בו, למשל ארוחה עשירה בחלבון לפני יציאה.`,
    });
  }

  if (flat && cardioPerWeek < 120) {
    tips.push({ id: 'cardio', icon: '🚶‍♀️', text: 'פעילות קלה מוסיפה הרבה: הליכה של 20–30 דקות, 3–4 פעמים בשבוע (גם בחלוקה לאורך היום). כל צעד נחשב.' });
  }

  if (strength14 < 4 && status !== 'unknown') {
    tips.push({ id: 'strength', icon: '🏋️‍♀️', text: 'בשבועיים האחרונים היו פחות מ-4 אימוני כוח. 2–3 אימונים בשבוע שומרים על השריר ועל חילוף החומרים.' });
  }

  return tips.slice(0, 4);
}
