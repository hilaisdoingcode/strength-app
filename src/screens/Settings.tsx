import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { GoalsEditor } from '../components/Goals';
import { goalRows } from '../logic/goals';

/** Section to open the next time Settings shows (e.g. "goals" from Home). */
let openNext: string | null = null;
export function openSettingsOn(id: string) {
  openNext = id;
}
import type { WorkoutId } from '../types';

export function Settings() {
  const { data, patch, get } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(() => {
    const o = openNext;
    openNext = null;
    return o;
  });
  const goalCount = goalRows(data).length;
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
  const theme = THEMES.find((t) => t.id === (data.meta.theme ?? 'default')) ?? THEMES[0];
  const nextId = nextWorkout(data.meta.lastWorkoutId);
  const nextName = data.program.workouts.find((w) => w.id === nextId)?.name ?? '';

  return (
    <div className="page">
      <Header title="הגדרות" />

      <div className="settings-menu">
        <MenuSection
          id="backup"
          open={open}
          setOpen={setOpen}
          icon="☁️"
          title="גיבוי"
          sub={`גיבוי אחרון: ${data.meta.lastBackupAt ? fmtDayName(data.meta.lastBackupAt) : 'עוד לא היה גיבוי'}`}
        >
          <p className="muted">
            כל הנתונים שמורים רק באייפון. גיבוי יוצר קובץ שאפשר לשמור ב-iCloud Drive או ב"קבצים".
          </p>
          <div className="btn-col">
            <button className="btn primary" onClick={doExport}>☁️ ייצוא גיבוי</button>
            <button className="btn secondary" onClick={restore.pickFile}>שחזור מגיבוי</button>
          </div>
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
        </MenuSection>

        <MenuSection id="goals" open={open} setOpen={setOpen} icon="🎯" title="יעדים" sub={goalCount ? `${goalCount} יעדים פעילים` : 'משקל, אימונים בשבוע, מדידות וכוח'}>
          <GoalsEditor />
        </MenuSection>

        <MenuSection id="theme" open={open} setOpen={setOpen} icon="🎨" title="ערכת נושא" sub={`${theme.mark} ${theme.label}`}>
          <div className="theme-list">
            {THEMES.map((t) => {
              const on = theme.id === t.id;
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
        </MenuSection>

        <MenuSection id="workouts" open={open} setOpen={setOpen} icon="🏋️‍♀️" title="אימונים" sub={`האימון הבא: ${nextId} · ${nextName}`}>
          <h3 className="sub-title">האימון הבא בסבב</h3>
          <Segmented
            options={data.program.workouts.map((w) => ({ value: w.id, label: `${w.id} · ${w.name}` }))}
            value={nextId}
            onChange={(id: WorkoutId) => patch({ meta: { ...get().meta, lastWorkoutId: lastBefore(id) } })}
          />
          <h3 className="sub-title">התוכנית</h3>
          <p className="muted small">לחיצה על תרגיל פותחת את היעד הבא שלו: סטים, חזרות, משקל, טווח חזרות וקפיצת משקל. השינויים נשמרים מיד.</p>
          <ProgramList />
        </MenuSection>

        <MenuSection id="help" open={open} setOpen={setOpen} icon="💡" title="איך משתמשים" sub="תשובות קצרות לשאלות נפוצות">
          <Help />
        </MenuSection>
      </div>

      {restore.hidden}

      <p className="about-line muted">
        גרסה {APP_VERSION} · שמירה קבועה של הנתונים:{' '}
        {persisted == null ? 'לא ידוע' : persisted ? 'מאושרת ✓' : 'לא מאושרת (כדאי לגבות באופן קבוע)'}
      </p>
    </div>
  );
}

/** One row of the settings menu; tapping it opens its content (one section open at a time). */
function MenuSection({
  id,
  open,
  setOpen,
  icon,
  title,
  sub,
  children,
}: {
  id: string;
  open: string | null;
  setOpen: (id: string | null) => void;
  icon: string;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isOpen = open === id;
  const toggle = () => {
    setOpen(isOpen ? null : id);
    if (!isOpen) setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  return (
    <div ref={ref} className={`card menu-section${isOpen ? ' open' : ''}`}>
      <button className="menu-row" onClick={toggle} aria-expanded={isOpen}>
        <span className="menu-icon">{icon}</span>
        <span className="menu-text">
          <span className="menu-title">{title}</span>
          <span className="menu-sub">{sub}</span>
        </span>
        <span className="menu-chevron" aria-hidden>‹</span>
      </button>
      {isOpen && <div className="menu-body">{children}</div>}
    </div>
  );
}
