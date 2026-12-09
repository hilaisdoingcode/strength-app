import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { exportBackup, readBackup } from '../data/backup';
import { fmtDayName } from '../logic/format';
import { lastBefore, nextWorkout } from '../logic/rotation';
import { Header, Segmented } from '../components/ui';
import { ProgramList } from '../components/ProgramList';
import { APP_VERSION } from '../version';
import { Help } from '../components/Help';
import type { WorkoutId } from '../types';

export function Settings() {
  const { data, patch, get, replaceAll } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  const doExport = async () => {
    try {
      const ok = await exportBackup(get());
      if (ok) {
        patch({ meta: { ...get().meta, lastBackupAt: new Date().toISOString() } });
        setMsg('הגיבוי נוצר ✓');
      }
    } catch (e) {
      setMsg(`הגיבוי נכשל: ${(e as Error).message}`);
    }
  };

  const doImport = async (file: File) => {
    try {
      const d = await readBackup(file);
      if (!confirm(`לשחזר את הגיבוי? כל הנתונים שבאפליקציה עכשיו יוחלפו בנתונים מהקובץ (${d.sessions.length} אימונים).`)) return;
      await replaceAll(d);
      setMsg('הגיבוי שוחזר ✓');
    } catch (e) {
      setMsg((e as Error).message);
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
            <button className="btn secondary" onClick={() => fileRef.current?.click()}>שחזור מגיבוי</button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void doImport(f);
            }}
          />
          {msg && <p className="toast-line">{msg}</p>}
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
