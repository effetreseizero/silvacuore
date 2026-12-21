/**
 * Versione dell'informativa privacy accettata dagli utenti.
 * Cambiarla (es. con la data della nuova informativa) fa ricomparire il popup di consenso a TUTTI gli utenti
 * al prossimo accesso: va fatto ogni volta che il testo dell'informativa cambia in modo sostanziale.
 */
export const PRIVACY_POLICY_VERSION = '2026-12-21-bozza';

/**
 * Indirizzo dell'informativa completa. DA COMPLETARE (Giacomo / Universita' della Basilicata):
 * finche' e' vuoto il link "Leggi l'informativa completa" non viene mostrato.
 */
export const PRIVACY_POLICY_URL = '';

/** Campi del documento Firestore users/{uid} scritti dall'app (le regole devono consentire solo questi). */
export interface UserConsent {
  privacy_accepted: boolean;
  privacy_version: string;
  privacy_accepted_at: number;
  email_consent: boolean;
  email_consent_at: number;
}
