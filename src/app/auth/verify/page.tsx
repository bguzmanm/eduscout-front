'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { setCandidateToken, verifyCandidateMagicLink } from '@/lib/api';

type State = 'loading' | 'success' | 'error';

function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) {
    return '/perfil?tab=alertas';
  }
  return next;
}

function AuthVerifyContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const next = searchParams.get('next');
  const [state, setState] = useState<State>('loading');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verifyCandidateMagicLink({ token })
      .then((result) => {
        setCandidateToken(result.token);
        setState('success');
        setMessage('¡Listo! Ya puedes acceder a tu perfil y tus alertas.');
        window.location.assign(safeNextPath(next));
      })
      .catch((error: Error) => {
        setState('error');
        setMessage(error.message);
      });
  }, [token, next]);

  if (!token) {
    return (
      <div className="bg-white border border-tiza rounded-xl p-8 text-center">
        <XCircle className="w-10 h-10 text-red-600 mx-auto mb-4" />
        <h1 className="text-xl font-display font-bold text-azul">
          No se pudo iniciar sesión
        </h1>
        <p className="text-sm text-piedra mt-2">
          Falta el token de acceso en el enlace.
        </p>
        <Link
          href="/perfil"
          className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
        >
          Solicitar un nuevo enlace
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white border border-tiza rounded-xl p-8 text-center">
      {state === 'loading' && (
        <>
          <Loader2 className="w-10 h-10 text-azul animate-spin mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            Ingresando a EduScout…
          </h1>
        </>
      )}
      {state === 'success' && (
        <>
          <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            Sesión iniciada
          </h1>
          <p className="text-sm text-piedra mt-2">{message}</p>
          <Link
            href="/perfil?tab=alertas"
            className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
          >
            Ir a mis alertas
          </Link>
        </>
      )}
      {state === 'error' && (
        <>
          <XCircle className="w-10 h-10 text-red-600 mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            No se pudo iniciar sesión
          </h1>
          <p className="text-sm text-piedra mt-2">{message}</p>
          <p className="text-xs text-piedra mt-2">
            El enlace tiene un solo uso y vence a los 15 minutos. Puedes
            solicitar uno nuevo desde tu perfil.
          </p>
          <Link
            href="/perfil"
            className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
          >
            Solicitar un nuevo enlace
          </Link>
        </>
      )}
    </div>
  );
}

export default function AuthVerifyPage() {
  return (
    <div className="pt-16 min-h-screen bg-arena">
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <Suspense
          fallback={
            <div className="bg-white border border-tiza rounded-xl p-8 text-center">
              <Loader2 className="w-10 h-10 text-azul animate-spin mx-auto" />
            </div>
          }
        >
          <AuthVerifyContent />
        </Suspense>
      </div>
    </div>
  );
}
