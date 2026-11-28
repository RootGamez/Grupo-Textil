export function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" focusable="false">
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" />
    </svg>
  );
}

/** Hilo rojo que cuelga de la etiqueta. */
export function HangThread() {
  return (
    <svg className="hilo-cuelga" viewBox="0 0 70 60" aria-hidden="true" focusable="false">
      <path d="M22 58 C 8 40, 30 22, 6 2" fill="none" stroke="#c13526" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Imperdible que sujeta la etiqueta. */
export function SafetyPin() {
  return (
    <svg className="imperdible" viewBox="0 0 58 22" aria-hidden="true" focusable="false">
      <path d="M6 11 H50 a6 6 0 0 0 0 -8 a6 6 0 0 0 -8 4 L8 15" fill="none" stroke="#8a99a8" strokeWidth="2" strokeLinecap="round" />
      <rect x="0" y="6" width="12" height="10" rx="3" fill="#b9c6d2" />
    </svg>
  );
}
