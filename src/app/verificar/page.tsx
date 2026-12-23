'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { verifyCandidateEmail } from '@/lib/api';

type State = 'loading' | 'success' | 'error';

function VerificarContent() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<State>('loading');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verifyCandidateEmail(token)
      .then((result) => {
        setState('success');
        setMessage(result.message);
      })
      .catch((error: Error) => {
        setState('error');
        setMessage(error.message);
      });
  }, [token]);

  if (!token) {
    return (
      <div className="bg-white border border-tiza rounded-xl p-8 text-center">
        <XCircle className="w-10 h-10 text-red-600 mx-auto mb-4" />
        <h1 className="text-xl font-display font-bold text-azul">
          No se pudo verificar el correo
        </h1>
        <p className="text-sm text-piedra mt-2">
          Falta el token de verificación en el enlace.
        </p>
        <Link
          href="/perfil"
          className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
        >
          Ir a mi perfil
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
            Verificando tu correo…
          </h1>
        </>
      )}
      {state === 'success' && (
        <>
          <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            Correo verificado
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
            No se pudo verificar el correo
          </h1>
          <p className="text-sm text-piedra mt-2">{message}</p>
          <p className="text-xs text-piedra mt-2">
            Si el enlace expiró, entra a tu perfil y pide un correo nuevo.
          </p>
          <Link
            href="/perfil"
            className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
          >
            Ir a mi perfil
          </Link>
        </>
      )}
    </div>
  );
}

export default function VerificarPage() {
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
          <VerificarContent />
        </Suspense>
      </div>
    </div>
  );
}
