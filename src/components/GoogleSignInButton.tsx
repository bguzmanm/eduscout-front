'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { Loader2 } from 'lucide-react';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'small' | 'medium' | 'large';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      locale?: string;
      logo_alignment?: 'left' | 'center';
      width?: number;
    },
  ) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

interface Props {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}

export default function GoogleSignInButton({ onCredential, disabled }: Props) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptError, setScriptError] = useState(false);

  useEffect(() => {
    if (
      !scriptReady ||
      !clientId ||
      !containerRef.current ||
      !window.google?.accounts?.id
    ) {
      return;
    }

    const accountsId = window.google.accounts.id;
    accountsId.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response.credential) onCredential(response.credential);
      },
    });
    accountsId.renderButton(containerRef.current, {
      theme: 'outline',
      size: 'large',
      shape: 'rectangular',
      text: 'continue_with',
      locale: 'es_CL',
      logo_alignment: 'left',
      width: Math.min(containerRef.current.clientWidth || 320, 380),
    });
  }, [scriptReady, clientId, onCredential]);

  if (!clientId || scriptError) {
    return (
      <p className="text-xs text-piedra text-center">
        El acceso con Google no está disponible en este momento. Puedes usar
        tu correo para ingresar.
      </p>
    );
  }

  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : ''}>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => setScriptError(true)}
      />
      <div ref={containerRef} className="flex justify-center min-h-[44px]" />
      {!scriptReady && !scriptError && (
        <div className="flex items-center justify-center gap-2 text-sm text-piedra py-3">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando acceso con Google…
        </div>
      )}
    </div>
  );
}
