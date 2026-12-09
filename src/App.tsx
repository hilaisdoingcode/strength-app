import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const VERSION = '0.1.0';

export default function App() {
  const [offlineReady, setOfflineReady] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [standalone] = useState(
    () => window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );

  useEffect(() => {
    registerSW({ immediate: true, onOfflineReady: () => setOfflineReady(true) });
    if (navigator.serviceWorker?.controller) setOfflineReady(true);
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <main className="screen">
      <div className="card">
        <div className="emoji">🌸</div>
        <h1>שלום עולם!</h1>
        <p>האפליקציה עובדת. זה רק מסך בדיקה. האימונים יגיעו בשלב 2.</p>
        <ul className="checks">
          <li className={standalone ? 'ok' : 'todo'}>
            {standalone ? '✓ פתוחה כאפליקציה ממסך הבית' : '○ פתוחה בדפדפן (עוד לא הוספת למסך הבית)'}
          </li>
          <li className={offlineReady ? 'ok' : 'todo'}>
            {offlineReady ? '✓ מוכנה לעבודה בלי אינטרנט' : '○ שומרת קבצים לעבודה בלי אינטרנט…'}
          </li>
          <li className="ok">{online ? '📶 יש חיבור לאינטרנט' : '✈️ אין חיבור, ובכל זאת עובדת'}</li>
        </ul>
        <p className="version">גרסה {VERSION}</p>
      </div>
    </main>
  );
}
