import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { backupText, exportBackup } from '../data/backup';
import { useRestore } from '../components/Restore';
import { fmtDayName } from '../logic/format';
import { lastBefore, nextWorkout } from '../logic/rotation';
import { Header, Segmented } from '../components/ui';
import { ProgramList } from '../components/ProgramList';
import { APP_VERSION } from '../version';
import { Help } from '../components/Help';
import { THEMES } from '../logic/theme';
import type { WorkoutId } from '../types';

export function Settings() {
  const { data, patch, get } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const restore = useRestore(setMsg);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  const doExport = async () => {
    try {
      const ok = await exportBackup(get());
      if (ok) {
        patch({ meta: { ...get().meta, lastBackupAt: new Date().toISOString() } });
        setMsg('הגיבוי נשמר ✓ כדאי לפתוח את הקובץ ב"קבצים" ולוודא שרואים בו הרבה טקסט.');
      }
    } catch (e) {
      setMsg(`הגיבוי נכשל: ${(e as Error).message}`);
    }
  };

  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(backupText(get()));
      patch({ meta: { ...get().meta, lastBackupAt: new Date().toISOString() } });
      setMsg('הגיבוי הועתק ✓ עכשיו פותחים פתק חדש ב"פתקים", מדביקים ושומרים.');
    } catch {
      setMsg('ההעתקה לא הצליחה. אפשר לנסות שוב.');
    }
  };
  return (
    <div className="page">
      <Header title="הגדרות" />

      <section>
        <h2 className="section-title">גיבוי</h2>
        <div className="card">
          <p className="muted">
            כל הנתונים שמורים רק באייפון. גיבוי יוצר קובץ שאפשר לשמור ב-iCloud Drive או ב"קבצים".
          </p>
          <p className="small">
            גיבוי אחרון: {data.meta.lastBackupAt ? fmtDayName(data.meta.lastBackupAt) : 'עוד לא היה גיבוי'}
          </p>
          <div className="btn-col">
            <button className="btn primary" onClick={doExport}>☁️ ייצוא גיבוי</button>
            <button className="btn secondary" onClick={restore.pickFile}>שחזור מגיבוי</button>
          </div>
          {restore.hidden}
          <details className="alt-backup">
            <summary>דרך נוספת: העתקה והדבקה</summary>
            <p className="muted small-text">
              מעתיקים את הגיבוי ומדביקים בפתק ב"פתקים" (או שולחים לעצמך). כדי לשחזר: מעתיקים את כל הטקסט מהפתק ומדביקים כאן.
            </p>
            <div className="btn-col">
              <button className="btn soft" onClick={doCopy}>📋 העתקת הגיבוי</button>
              <button className="btn ghost" onClick={restore.openPaste}>הדבקת גיבוי לשחזור</button>
            </div>
          </details>
          {msg && <p className="toast-line">{msg}</p>}
        </div>
      </section>

      <section>
        <h2 className="section-title">ערכת נושא</h2>
        <div className="theme-list">
          {THEMES.map((t) => {
            const on = (data.meta.theme ?? 'default') === t.id;
            return (
              <button
                key={t.id}
                className={`theme-opt${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => patch({ meta: { ...get().meta, theme: t.id } })}
              >
                <span className="t-emoji">{t.mark}</span>
                <span className="t-name">{t.label}</span>
                <span className="swatches">
                  {t.swatches.map((c) => (
                    <span key={c} style={{ background: c }} />
                  ))}
                </span>
                {on && <span className="muted">✓</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="section-title">האימון הבא בסבב</h2>
        <div className="card">
          <Segmented
            options={data.program.workouts.map((w) => ({ value: w.id, label: `${w.id} · ${w.name}` }))}
            value={nextWorkout(data.meta.lastWorkoutId)}
            onChange={(id: WorkoutId) => patch({ meta: { ...get().meta, lastWorkoutId: lastBefore(id) } })}
          />
        </div>
      </section>

      <section>
        <h2 className="section-title">התוכנית</h2>
        <p className="muted small">לחיצה על תרגיל פותחת את היעד הבא שלו: סטים, חזרות, משקל, טווח חזרות וקפיצת משקל. השינויים נשמרים מיד.</p>
        <ProgramList />
      </section>

      <section>
        <h2 className="section-title">איך משתמשים</h2>
        <Help />
      </section>

      <section>
        <h2 className="section-title">על האפליקציה</h2>
        <div className="card small">
          <div>גרסה {APP_VERSION}</div>
          <div>
            שמירה קבועה של הנתונים:{' '}
            {persisted == null ? 'לא ידוע' : persisted ? 'מאושרת ✓' : 'לא מאושרת (כדאי לגבות באופן קבוע)'}
          </div>
        </div>
      </section>
    </div>
  );
}
