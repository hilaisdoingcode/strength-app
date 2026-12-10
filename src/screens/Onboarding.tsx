import { useState } from 'react';
import { useStore } from '../store';
import { requestPersistence } from '../data/db';
import { ProgramList } from '../components/ProgramList';
import { Header } from '../components/ui';
import { useRestore } from '../components/Restore';
import { themeOf } from '../logic/theme';

export function Onboarding() {
  const { patch, get } = useStore();
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const restore = useRestore(setMsg);

  const done = () => {
    void requestPersistence();
    patch({ meta: { ...get().meta, onboarded: true } });
    window.scrollTo(0, 0);
  };

  if (step === 0) {
    return (
      <div className="page center-page">
        <div className="card welcome pop">
          <div className="emoji">💪{themeOf(get().meta.theme).mark}</div>
          <h1>היוש!</h1>
          <p>
            זו האפליקציה האישית שלך לאימוני כוח. היא זוכרת מה עשית בכל אימון, ומחשבת לבד מה לעשות בפעם הבאה.
          </p>
          <p>
            לפני שמתחילים, כדאי לעבור על ערכי ההתחלה של כל תרגיל: משקל, חזרות, טווח חזרות וקפיצת משקל. אפשר לשנות הכל גם
            אחר כך בהגדרות.
          </p>
          <button className="btn primary big" onClick={() => setStep(1)}>
            לעבור על הערכים
          </button>
          <div className="restore-box">
            <p className="muted small-text">כבר השתמשת באפליקציה ויש לך גיבוי?</p>
            <button className="btn soft" onClick={restore.pickFile}>📂 שחזור מקובץ גיבוי</button>
            <button className="btn ghost small" onClick={restore.openPaste}>או הדבקת טקסט גיבוי</button>
            {msg && <p className="toast-line">{msg}</p>}
          </div>
          {restore.hidden}
        </div>
      </div>
    );
  }

  return (
    <div className="page with-bottom-bar">
      <Header title="ערכי ההתחלה" onBack={() => setStep(0)} />
      <p className="muted small">
        לחיצה על תרגיל פותחת אותו לעריכה. ברומניין, בסטפ אפ החופשי ובשתי הגרסאות החופשיות של ההיפ טראסט כבר הוכנסה ההעלאה
        שכתבת בהערות.
      </p>
      <ProgramList />
      <div className="bottom-bar">
        <button className="btn primary grow" onClick={done}>
          הכל נכון, מתחילים
        </button>
      </div>
    </div>
  );
}
