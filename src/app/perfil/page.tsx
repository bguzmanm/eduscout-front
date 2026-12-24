'use client';

import { FormEvent, useCallback, useEffect, useSyncExternalStore, useState } from 'react';
import Link from 'next/link';
import {
  User,
  Mail,
  Phone,
  FileText,
  Upload,
  LogOut,
  Bell,
  Loader2,
  Download,
  KeyRound,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  CandidateProfile,
  changeCandidatePassword,
  clearCandidateToken,
  createTelegramLink,
  downloadCandidateCv,
  getCandidateMe,
  getCandidateToken,
  googleLoginCandidate,
  loginCandidate,
  registerCandidate,
  requestCandidateMagicLink,
  resendVerificationEmail,
  setCandidateToken,
  unlinkTelegram,
  updateCandidateMe,
  uploadCandidateCv,
} from '@/lib/api';
import { getAttribution } from '@/lib/attribution';
import AlertsPanel from '@/components/AlertsPanel';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import SavedJobsPanel from '@/components/SavedJobsPanel';

type AuthMode = 'login' | 'register';
type PerfilTab = 'datos' | 'alertas' | 'guardados';

const TABS: { value: PerfilTab; label: string }[] = [
  { value: 'datos', label: 'Mis datos' },
  { value: 'alertas', label: 'Mis alertas' },
  { value: 'guardados', label: 'Mis guardados' },
];

const MAX_CV_SIZE = 5 * 1024 * 1024;

function formatSize(bytes: number | null): string {
  if (!bytes) return '-';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function subscribeToUrl(callback: () => void) {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
}

function readTabFromUrl(): PerfilTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'alertas' || tab === 'guardados') return tab;
  return 'datos';
}

function useUrlTab(): PerfilTab {
  return useSyncExternalStore(
    subscribeToUrl,
    readTabFromUrl,
    (): PerfilTab => 'datos',
  );
}

function isPdfFile(file: File): boolean {
  return !(file.type && file.type !== 'application/pdf');
}

function redirectAfterLogin(token: string, redirectToAlerts = false): void {
  setCandidateToken(token);
  const next = new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    window.location.assign(next);
  } else if (redirectToAlerts) {
    window.location.assign('/perfil?tab=alertas');
  } else {
    window.location.reload();
  }
}

function isPdfMagic(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer);
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export default function PerfilPage() {
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const tab = useUrlTab();
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<AuthMode>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [showPasswordAuth, setShowPasswordAuth] = useState(false);
  const [magicEmail, setMagicEmail] = useState('');
  const [magicLoading, setMagicLoading] = useState(false);
  const [magicMessage, setMagicMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [phone, setPhone] = useState('');
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyTelegram, setNotifyTelegram] = useState(false);
  const [digestFrequency, setDigestFrequency] = useState<'instant' | 'weekly'>(
    'instant',
  );
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState<string | null>(null);
  const [telegramLoading, setTelegramLoading] = useState(false);
  const [telegramMessage, setTelegramMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvLoading, setCvLoading] = useState(false);
  const [cvDownloadName, setCvDownloadName] = useState<string | null>(null);

  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const hydrated = useHydrated();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      const t = getCandidateToken();
      if (!t) {
        setProfile(null);
        setLoading(false);
        return;
      }
      try {
        const me = await getCandidateMe(t);
        if (!cancelled) {
          setProfile(me);
          setToken(t);
          setPhone(me.phone ?? '');
          setNotifyEmail(me.notifications?.email ?? true);
          setNotifyTelegram(me.notifications?.telegram ?? false);
          setDigestFrequency(me.digestFrequency ?? 'instant');
        }
      } catch {
        if (!cancelled) {
          clearCandidateToken();
          setProfile(null);
          setToken(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function selectTab(next: PerfilTab) {
    window.history.replaceState(
      null,
      '',
      next === 'datos' ? '/perfil' : `/perfil?tab=${next}`,
    );
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  const handleGoogleCredential = useCallback(async (idToken: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await googleLoginCandidate({ idToken });
      redirectAfterLogin(result.token, true);
    } catch (err) {
      setAuthError((err as Error).message);
      setAuthLoading(false);
    }
  }, []);

  async function handleMagicSubmit(e: FormEvent) {
    e.preventDefault();
    setMagicMessage(null);
    setMagicLoading(true);
    try {
      const result = await requestCandidateMagicLink({ email: magicEmail });
      setMagicMessage({ type: 'success', text: result.message });
    } catch (err) {
      setMagicMessage({
        type: 'error',
        text: (err as Error).message,
      });
    } finally {
      setMagicLoading(false);
    }
  }

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result =
        mode === 'login'
          ? await loginCandidate({ email: authEmail, password: authPassword })
          : await registerCandidate({
              name: authName,
              email: authEmail,
              password: authPassword,
              ...getAttribution(),
            });
      redirectAfterLogin(result.token);
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    clearCandidateToken();
    setProfile(null);
    setToken(null);
    setAuthEmail('');
    setAuthPassword('');
    setAuthName('');
    setAuthError(null);
    setMagicEmail('');
    setMagicMessage(null);
  }

  async function handleSavePhone() {
    const t = getCandidateToken();
    if (!t) return;
    setPhoneLoading(true);
    setSavedMessage(null);
    try {
      const updated = await updateCandidateMe(t, { phone });
      setProfile(updated);
      setSavedMessage('Teléfono actualizado con éxito.');
    } catch (err) {
      setSavedMessage((err as Error).message);
    } finally {
      setPhoneLoading(false);
    }
  }

  function applyProfile(updated: CandidateProfile) {
    setProfile(updated);
    setNotifyEmail(updated.notifications?.email ?? true);
    setNotifyTelegram(updated.notifications?.telegram ?? false);
    setDigestFrequency(updated.digestFrequency ?? 'instant');
  }

  async function handleResendVerification() {
    const t = getCandidateToken();
    if (!t) return;
    setVerifyLoading(true);
    setVerifyMessage(null);
    try {
      const result = await resendVerificationEmail(t);
      setVerifyMessage(result.message);
    } catch (err) {
      setVerifyMessage((err as Error).message);
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleSaveNotifications() {
    const t = getCandidateToken();
    if (!t) return;
    setNotifyLoading(true);
    setNotifyMessage(null);
    try {
      const updated = await updateCandidateMe(t, {
        notifyByEmail: notifyEmail,
        notifyByTelegram: notifyTelegram,
        digestFrequency,
      });
      applyProfile(updated);
      setNotifyMessage('Preferencias de notificación guardadas.');
    } catch (err) {
      setNotifyMessage((err as Error).message);
    } finally {
      setNotifyLoading(false);
    }
  }

  async function handleLinkTelegram() {
    const t = getCandidateToken();
    if (!t) return;
    setTelegramLoading(true);
    setTelegramMessage(null);
    try {
      const link = await createTelegramLink(t);
      if (!link.url) {
        setTelegramMessage({
          type: 'error',
          text: 'El bot de Telegram no está disponible por ahora. Inténtalo más tarde.',
        });
        return;
      }
      window.open(link.url, '_blank', 'noopener,noreferrer');
      setTelegramMessage({
        type: 'success',
        text: 'Abrimos Telegram en una pestaña nueva. Presiona "Iniciar" en el bot y luego vuelve aquí a actualizar el estado.',
      });
    } catch (err) {
      setTelegramMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setTelegramLoading(false);
    }
  }

  async function handleRefreshTelegram() {
    const t = getCandidateToken();
    if (!t) return;
    setTelegramLoading(true);
    setTelegramMessage(null);
    try {
      const updated = await getCandidateMe(t);
      applyProfile(updated);
      setTelegramMessage(
        updated.notifications?.telegramLinked
          ? { type: 'success', text: '¡Telegram vinculado! Ya recibirás tus alertas por aquí.' }
          : {
              type: 'error',
              text: 'Aún no detectamos la vinculación. Abre el bot y presiona "Iniciar".',
            },
      );
    } catch (err) {
      setTelegramMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setTelegramLoading(false);
    }
  }

  async function handleUnlinkTelegram() {
    const t = getCandidateToken();
    if (!t) return;
    setTelegramLoading(true);
    setTelegramMessage(null);
    try {
      await unlinkTelegram(t);
      const updated = await getCandidateMe(t);
      applyProfile(updated);
      setTelegramMessage({
        type: 'success',
        text: 'Telegram desvinculado con éxito.',
      });
    } catch (err) {
      setTelegramMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setTelegramLoading(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    const t = getCandidateToken();
    if (!t) return;
    if (pwNew !== pwConfirm) {
      setPwMessage({
        type: 'error',
        text: 'Las contraseñas nuevas no coinciden.',
      });
      return;
    }
    setPwLoading(true);
    setPwMessage(null);
    try {
      const result = await changeCandidatePassword(t, {
        currentPassword: pwCurrent,
        newPassword: pwNew,
      });
      setCandidateToken(result.token);
      setPwCurrent('');
      setPwNew('');
      setPwConfirm('');
      setPwMessage({
        type: 'success',
        text: 'Contraseña actualizada con éxito.',
      });
    } catch (err) {
      setPwMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setPwLoading(false);
    }
  }

  async function handleUploadCv() {
    const t = getCandidateToken();
    if (!t || !cvFile) return;
    setCvError(null);
    setCvLoading(true);
    try {
      if (cvFile.size > MAX_CV_SIZE) {
        throw new Error('El CV no puede superar los 5 MB');
      }
      if (!isPdfFile(cvFile)) {
        throw new Error('El CV debe ser un archivo PDF');
      }
      const magic = await cvFile.arrayBuffer();
      if (!isPdfMagic(magic.slice(0, 8))) {
        throw new Error('El archivo no es un PDF válido');
      }
      const updated = await uploadCandidateCv(t, cvFile);
      setProfile(updated);
      setCvFile(null);
      setSavedMessage('CV subido con éxito. Aún no se procesa para IA.');
    } catch (err) {
      setCvError((err as Error).message);
    } finally {
      setCvLoading(false);
    }
  }

  async function handleDownloadCv() {
    const t = getCandidateToken();
    if (!t) return;
    try {
      const blob = await downloadCandidateCv(t);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = cvDownloadName ?? 'cv.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setCvError((err as Error).message);
    }
  }

  if (loading) {
    return (
      <div className="pt-16 min-h-screen flex items-center justify-center bg-arena">
        <Loader2 className="w-8 h-8 text-azul animate-spin" />
      </div>
    );
  }

  return (
    <div className="pt-16 min-h-screen bg-arena">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl font-display font-bold text-azul mb-8">
          Mi perfil
        </h1>

        {!profile || !token ? (
          <div className="bg-white border border-tiza rounded-xl p-8">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-azul/10 mb-4">
                <User className="w-7 h-7 text-azul" />
              </div>
              <h2 className="text-xl font-display font-bold text-azul">
                Inicia sesión o crea tu perfil
              </h2>
              <p className="text-sm text-piedra mt-1">
                Crea tu perfil para encontrar ofertas que calcen contigo y
                recibir alertas.
              </p>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5 mb-5">
                {authError}
              </div>
            )}

            {/* 1. Acceso principal con Google */}
            <GoogleSignInButton
              onCredential={handleGoogleCredential}
              disabled={authLoading}
            />
            {authLoading && (
              <p className="flex items-center justify-center gap-2 text-sm text-piedra mt-3">
                <Loader2 className="w-4 h-4 animate-spin" />
                Iniciando sesión…
              </p>
            )}

            <div className="flex items-center gap-3 my-6">
              <span className="h-px flex-1 bg-tiza" />
              <span className="text-xs text-piedra">o</span>
              <span className="h-px flex-1 bg-tiza" />
            </div>

            {/* 2. Acceso con enlace mágico por correo */}
            <form onSubmit={handleMagicSubmit} className="space-y-3">
              <label
                htmlFor="magic-email"
                className="block text-sm font-medium text-azul"
              >
                Recibir enlace en mi correo
              </label>
              <input
                id="magic-email"
                type="email"
                required
                autoComplete="email"
                value={magicEmail}
                onChange={(e) => setMagicEmail(e.target.value)}
                className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                placeholder="tu@correo.cl"
              />
              <button
                type="submit"
                disabled={!hydrated || magicLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-marino rounded-lg hover:bg-azul transition-colors disabled:opacity-60"
              >
                {magicLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Enviando enlace…
                  </>
                ) : (
                  'Envíame un enlace de acceso'
                )}
              </button>
              <p className="text-xs text-piedra text-center">
                Te enviaremos un enlace de un solo uso, válido por 15 minutos.
              </p>
              {magicMessage && (
                <p
                  className={`text-xs rounded-lg px-3 py-2 ${
                    magicMessage.type === 'success'
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {magicMessage.text}
                </p>
              )}
            </form>

            {/* 3. Login / registro tradicional como opción secundaria */}
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordAuth((value) => !value);
                  setAuthError(null);
                }}
                className="text-sm font-medium text-azul hover:text-marino underline underline-offset-2 transition-colors"
              >
                {showPasswordAuth
                  ? 'Ocultar acceso con contraseña'
                  : 'Usar correo y contraseña'}
              </button>
            </div>

            {showPasswordAuth && (
              <div className="mt-6 pt-6 border-t border-tiza">
                <div className="flex rounded-lg bg-tiza/40 p-1 mb-6 w-fit mx-auto">
                  {(['login', 'register'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setAuthError(null);
                      }}
                      className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        mode === m
                          ? 'bg-white text-azul shadow-sm'
                          : 'text-piedra hover:text-azul'
                      }`}
                    >
                      {m === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-5">
                  {mode === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-sm font-medium text-azul mb-1"
                      >
                        Nombre completo
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                        placeholder="Ej: María Fernanda Rojas"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-sm font-medium text-azul mb-1"
                    >
                      Correo electrónico
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                      placeholder="tu@correo.cl"
                    />
                    {mode === 'register' && (
                      <p className="text-xs text-piedra mt-1">
                        Lo usaremos solo para iniciar sesión y, si activas una
                        alerta, enviarte nuevas ofertas.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-azul mb-1"
                    >
                      Contraseña
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={mode === 'register' ? 8 : undefined}
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                      placeholder="••••••••"
                    />
                    {mode === 'register' && (
                      <p className="text-xs text-piedra mt-1">
                        Mínimo 8 caracteres, con letras y números.
                      </p>
                    )}
                    {mode === 'login' && (
                      <div className="flex justify-end mt-1">
                        <Link
                          href="/recuperar"
                          className="text-xs font-medium text-azul hover:text-marino underline underline-offset-2 transition-colors"
                        >
                          ¿Olvidaste tu contraseña?
                        </Link>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!hydrated || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-azul/90 transition-colors disabled:opacity-60"
                  >
                    {authLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Procesando…
                      </>
                    ) : !hydrated ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Cargando…
                      </>
                    ) : mode === 'login' ? (
                      'Ingresar'
                    ) : (
                      'Crear mi perfil'
                    )}
                  </button>

                  {mode === 'register' && (
                    <p className="text-xs text-piedra mt-3 text-center">
                      Tus datos se usan solo para autenticación, alertas y
                      sugerencias de ofertas. No los compartimos con terceros.
                    </p>
                  )}
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {profile.emailVerified === false && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5">
                <p className="text-sm font-semibold text-azul">
                  Confirma tu correo electrónico
                </p>
                <p className="text-sm text-piedra mt-1">
                  Te enviamos un enlace a {profile.email}. Debes verificarlo
                  para poder activar alertas y recibir avisos.
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={verifyLoading}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors disabled:opacity-60"
                  >
                    {verifyLoading && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    Reenviar correo
                  </button>
                  {verifyMessage && (
                    <p className="text-xs text-piedra">{verifyMessage}</p>
                  )}
                </div>
              </div>
            )}

            <div
              className="flex rounded-lg bg-tiza/40 p-1 w-fit"
              role="tablist"
            >
              {TABS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => selectTab(value)}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    tab === value
                      ? 'bg-white text-azul shadow-sm'
                      : 'text-piedra hover:text-azul'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'alertas' ? (
              <AlertsPanel token={token} />
            ) : tab === 'guardados' ? (
              <SavedJobsPanel token={token} />
            ) : (
              <>
                <div className="bg-white border border-tiza rounded-xl p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                    <div className="w-16 h-16 rounded-full bg-azul/10 flex items-center justify-center shrink-0">
                      <span className="text-xl font-display font-bold text-azul">
                        {profile.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-xl font-display font-bold text-azul truncate">
                        {profile.name}
                      </h2>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <p className="text-sm text-piedra flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" />
                          {profile.email}
                        </p>
                        {profile.authProvider === 'google' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-azul bg-azul/10 rounded-full">
                            Google
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('alertas')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-azul rounded-lg hover:bg-marino transition-colors shrink-0"
                    >
                      <Bell className="w-4 h-4" />
                      Ver mis alertas
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-tiza rounded-xl p-8">
                  <h3 className="text-lg font-display font-bold text-azul mb-4">
                    Información de contacto
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                    <div className="flex-1 w-full">
                      <label
                        htmlFor="phone"
                        className="block text-sm font-medium text-azul mb-1 flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Teléfono (opcional)
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                        placeholder="+56 9 1234 5678"
                      />
                      <p className="text-xs text-piedra mt-1">
                        Opcional. Lo usaremos únicamente para avisarte de nuevas
                        ofertas si activas una alerta.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSavePhone}
                      disabled={phoneLoading}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-azul rounded-lg hover:bg-azul/90 transition-colors disabled:opacity-60 w-full sm:w-auto justify-center"
                    >
                      {phoneLoading && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Guardar
                    </button>
                  </div>
                  {savedMessage && (
                    <p className="text-sm text-piedra mt-2">{savedMessage}</p>
                  )}
                </div>

                <div className="bg-white border border-tiza rounded-xl p-8">
                  <h3 className="text-lg font-display font-bold text-azul mb-2">
                    Notificaciones
                  </h3>
                  <p className="text-sm text-piedra mb-5">
                    Elige cómo quieres recibir las nuevas ofertas que calcen con
                    tus alertas. La preferencia aplica a todas tus alertas.
                  </p>

                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <Mail className="w-5 h-5 text-azul mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-azul">
                            Correo electrónico
                          </p>
                          <p className="text-xs text-piedra mt-0.5">
                            Te enviamos un resumen a {profile.email} ·{' '}
                            {profile.emailVerified
                              ? 'correo verificado'
                              : 'correo pendiente de verificar'}.
                          </p>
                          {profile.emailSuppressed && (
                            <p className="text-xs text-amber-800 mt-1">
                              Los envíos se pausaron tras un rebote de entrega.
                              Activa el interruptor y guarda tus preferencias
                              para reintentar.
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyEmail}
                        aria-label="Notificaciones por correo electrónico"
                        onClick={() => {
                          setNotifyEmail((v) => !v);
                          setNotifyMessage(null);
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          notifyEmail ? 'bg-azul' : 'bg-tiza'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            notifyEmail ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="border-t border-tiza/60 pt-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <Send className="w-5 h-5 text-azul mt-0.5 shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-azul">
                              Telegram
                            </p>
                            <p className="text-xs text-piedra mt-0.5">
                              {profile.notifications?.telegramLinked
                                ? 'Tu cuenta está vinculada al bot de EduScout.'
                                : 'Conéctalo con el bot una sola vez para recibir alertas al instante.'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={notifyTelegram}
                          aria-label="Notificaciones por Telegram"
                          onClick={() => {
                            setNotifyTelegram((v) => !v);
                            setNotifyMessage(null);
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            notifyTelegram ? 'bg-azul' : 'bg-tiza'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              notifyTelegram ? 'translate-x-5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        {profile.notifications?.telegramLinked ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700">
                              ● Conectado
                            </span>
                            <button
                              type="button"
                              onClick={handleUnlinkTelegram}
                              disabled={telegramLoading}
                              className="text-xs font-medium text-red-700 hover:text-red-800 underline underline-offset-2 transition-colors disabled:opacity-60"
                            >
                              Desvincular Telegram
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={handleLinkTelegram}
                              disabled={telegramLoading}
                              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-azul rounded-lg hover:bg-azul/90 transition-colors disabled:opacity-60"
                            >
                              {telegramLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              Vincular Telegram
                            </button>
                            <button
                              type="button"
                              onClick={handleRefreshTelegram}
                              disabled={telegramLoading}
                              className="text-xs font-medium text-azul hover:text-marino underline underline-offset-2 transition-colors disabled:opacity-60"
                            >
                              Ya vinculé, actualizar estado
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {telegramMessage && (
                    <p
                      className={`text-sm mt-3 ${
                        telegramMessage.type === 'success'
                          ? 'text-green-700'
                          : 'text-red-700'
                      }`}
                    >
                      {telegramMessage.text}
                    </p>
                  )}

                  <div className="border-t border-tiza/60 pt-4 mt-4">
                    <label
                      htmlFor="digest-frequency"
                      className="block text-sm font-medium text-azul mb-1"
                    >
                      Frecuencia del resumen por correo
                    </label>
                    <select
                      id="digest-frequency"
                      value={digestFrequency}
                      onChange={(e) => {
                        setDigestFrequency(
                          e.target.value === 'weekly' ? 'weekly' : 'instant',
                        );
                        setNotifyMessage(null);
                      }}
                      className="w-full sm:w-auto px-3 py-2 border border-tiza rounded-lg bg-white text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50"
                    >
                      <option value="instant">
                        Al instante (en cada actualización de ofertas)
                      </option>
                      <option value="weekly">
                        Resumen semanal (lunes por la mañana)
                      </option>
                    </select>
                    <p className="text-xs text-piedra mt-1.5">
                      Si solo usas Telegram, sus avisos llegan al instante. Si
                      tienes correo y Telegram activos en semanal, ambos se
                      envían el lunes.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-5">
                    <button
                      type="button"
                      onClick={handleSaveNotifications}
                      disabled={notifyLoading}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-azul rounded-lg hover:bg-azul/90 transition-colors disabled:opacity-60"
                    >
                      {notifyLoading && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Guardar preferencias
                    </button>
                    {notifyMessage && (
                      <p className="text-sm text-piedra">{notifyMessage}</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-tiza rounded-xl p-8">
                  <h3 className="text-lg font-display font-bold text-azul mb-2">
                    Mi CV
                  </h3>
                  <p className="text-sm text-piedra mb-4">
                    Adjunta tu CV en formato PDF (máx. 5 MB). Tu CV se usará
                    solo para sugerirte ofertas que calcen con tu perfil; aún no
                    se procesa con IA.
                  </p>

                  {profile.cv.fileName && (
                    <div className="flex items-center justify-between gap-4 bg-tiza/40 rounded-lg px-4 py-3 mb-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-5 h-5 text-azul shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-azul truncate">
                            {profile.cv.fileName}
                          </p>
                          <p className="text-xs text-piedra">
                            {formatSize(profile.cv.sizeBytes)} · subido el{' '}
                            {profile.cv.uploadedAt
                              ? new Date(
                                  profile.cv.uploadedAt,
                                ).toLocaleDateString('es-CL', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  timeZone: 'America/Santiago',
                                })
                              : '-'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (profile.cv.fileName) {
                            setCvDownloadName(profile.cv.fileName);
                            await handleDownloadCv();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-azul hover:text-marino transition-colors shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        Descargar
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                    <input
                      id="cv-file"
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => {
                        setCvFile(e.target.files?.[0] ?? null);
                        setCvError(null);
                      }}
                      className="block w-full text-sm text-piedra file:mr-4 file:px-4 file:py-2 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-azul/10 file:text-azul hover:file:bg-azul/20 file:cursor-pointer transition-colors"
                    />
                    <button
                      type="button"
                      onClick={handleUploadCv}
                      disabled={!cvFile || cvLoading}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-dorado rounded-lg hover:bg-dorado/90 transition-colors disabled:opacity-50"
                    >
                      {cvLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {profile.cv.fileName ? 'Reemplazar CV' : 'Subir CV'}
                    </button>
                  </div>
                  {cvError && (
                    <p className="text-sm text-red-700 mt-3">{cvError}</p>
                  )}
                </div>

                <div className="bg-white border border-tiza rounded-xl p-8">
                  <h3 className="text-lg font-display font-bold text-azul mb-4 flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-piedra" />
                    {profile.authProvider === 'google' || profile.authProvider === 'magic_link'
                      ? 'Seguridad y contraseña'
                      : 'Cambiar contraseña'}
                  </h3>
                  {profile.authProvider === 'google' ? (
                    <div className="bg-arena/70 border border-tiza rounded-xl p-5 flex items-start gap-3.5">
                      <div className="p-2 rounded-lg bg-azul/10 text-azul shrink-0 mt-0.5">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-azul">
                          Cuenta autenticada con Google
                        </h4>
                        <p className="text-sm text-piedra mt-1 leading-relaxed">
                          Tu cuenta fue creada mediante la autenticación de Google, por lo que no tiene una contraseña asociada en EduScout ni es posible cambiarla desde aquí. La seguridad y el acceso a tu cuenta se gestionan directamente a través de Google.
                        </p>
                      </div>
                    </div>
                  ) : profile.authProvider === 'magic_link' ? (
                    <div className="bg-arena/70 border border-tiza rounded-xl p-5 flex items-start gap-3.5">
                      <div className="p-2 rounded-lg bg-azul/10 text-azul shrink-0 mt-0.5">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-azul">
                          Acceso con enlace por correo
                        </h4>
                        <p className="text-sm text-piedra mt-1 leading-relaxed">
                          Tu cuenta ingresa mediante enlaces enviados a tu correo electrónico, por lo que no utiliza una contraseña en EduScout.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <form onSubmit={handleChangePassword} className="space-y-4">
                        <div>
                          <label
                            htmlFor="pw-current"
                            className="block text-sm font-medium text-azul mb-1"
                          >
                            Contraseña actual
                          </label>
                          <input
                            id="pw-current"
                            type="password"
                            autoComplete="current-password"
                            value={pwCurrent}
                            onChange={(e) => setPwCurrent(e.target.value)}
                            required
                            className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                            placeholder="••••••••"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="pw-new"
                              className="block text-sm font-medium text-azul mb-1"
                            >
                              Nueva contraseña
                            </label>
                            <input
                              id="pw-new"
                              type="password"
                              autoComplete="new-password"
                              value={pwNew}
                              onChange={(e) => setPwNew(e.target.value)}
                              required
                              minLength={8}
                              maxLength={100}
                              className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                              placeholder="••••••••"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="pw-confirm"
                              className="block text-sm font-medium text-azul mb-1"
                            >
                              Repetir nueva contraseña
                            </label>
                            <input
                              id="pw-confirm"
                              type="password"
                              autoComplete="new-password"
                              value={pwConfirm}
                              onChange={(e) => setPwConfirm(e.target.value)}
                              required
                              minLength={8}
                              maxLength={100}
                              className="w-full px-3 py-2 border border-tiza rounded-lg text-sm text-azul focus:outline-none focus:ring-2 focus:ring-dorado/50 focus:border-dorado transition-colors"
                              placeholder="••••••••"
                            />
                          </div>
                        </div>
                        <p className="text-xs text-piedra mt-1">
                          Mínimo 8 caracteres, con letras y números.
                        </p>
                        <button
                          type="submit"
                          disabled={pwLoading}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-azul rounded-lg hover:bg-azul/90 transition-colors disabled:opacity-60"
                        >
                          {pwLoading && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          Cambiar contraseña
                        </button>
                      </form>
                      {pwMessage && (
                        <p
                          className={`text-sm mt-3 ${
                            pwMessage.type === 'error'
                              ? 'text-red-700'
                              : 'text-green-700'
                          }`}
                        >
                          {pwMessage.text}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 text-sm font-medium text-piedra hover:text-red-700 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}