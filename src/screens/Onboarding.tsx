import { useState } from 'react';
import { useStore } from '../store';
import { requestPersistence } from '../data/db';
import { ProgramList } from '../components/ProgramList';
import { Header } from '../components/ui';

export function Onboarding() {
  const { patch, get } = useStore();
  const [step, setStep] = useState(0);

  const done = () => {
    void requestPersistence();
    patch({ meta: { ...get().meta, onboarded: true } });
    window.scrollTo(0, 0);
  };

  if (step === 0) {
    return (
      <div className="page center-page">
        <div className="card welcome pop">
          <div className="emoji">🌸</div>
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
