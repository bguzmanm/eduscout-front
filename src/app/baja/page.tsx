'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, MailX, XCircle } from 'lucide-react';
import { unsubscribeCandidateEmail } from '@/lib/api';

type State = 'idle' | 'loading' | 'success' | 'error';

function BajaContent() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<State>('idle');
  const [message, setMessage] = useState('');

  async function confirm() {
    if (!token) return;
    setState('loading');
    try {
      const result = await unsubscribeCandidateEmail(token);
      setMessage(result.message);
      setState('success');
    } catch (error) {
      setMessage((error as Error).message);
      setState('error');
    }
  }

  return (
    <div className="bg-white border border-tiza rounded-xl p-8 text-center">
      {state === 'success' ? (
        <>
          <MailX className="w-10 h-10 text-azul mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            Baja registrada
          </h1>
          <p className="text-sm text-piedra mt-2">{message}</p>
          <Link
            href="/perfil"
            className="inline-flex items-center justify-center mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors"
          >
            Ir a mi perfil
          </Link>
        </>
      ) : (
        <>
          <MailX className="w-10 h-10 text-azul mx-auto mb-4" />
          <h1 className="text-xl font-display font-bold text-azul">
            ¿Dejar de recibir alertas por correo?
          </h1>
          <p className="text-sm text-piedra mt-2">
            Al confirmar, no volverás a recibir correos de alertas de EduScout.
            Puedes reactivarlos cuando quieras desde tu perfil.
          </p>
          {state === 'error' && (
            <p className="text-sm text-red-700 mt-3">{message}</p>
          )}
          {!token ? (
            <p className="text-sm text-red-700 mt-4">
              Falta el token de baja en el enlace.
            </p>
          ) : (
            <button
              type="button"
              onClick={confirm}
              disabled={state === 'loading'}
              className="inline-flex items-center justify-center gap-2 mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-azul rounded-lg hover:bg-marino transition-colors disabled:opacity-60"
            >
              {state === 'loading' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Confirmar baja
            </button>
          )}
          <p className="text-xs text-piedra mt-6">
            <XCircle className="w-3 h-3 inline mr-1" />
            También puedes pausar alertas individuales en tu perfil.
          </p>
        </>
      )}
    </div>
  );
}

export default function BajaPage() {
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
          <BajaContent />
        </Suspense>
      </div>
    </div>
  );
}
