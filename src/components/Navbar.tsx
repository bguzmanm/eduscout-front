'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Bookmark,
  ChevronDown,
  Compass,
  LogIn,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { CANDIDATE_AUTH_EVENT, clearCandidateToken, getCandidateToken } from '@/lib/api';

const NAV_LINKS = [
  { href: '/ofertas', label: 'Buscar ofertas', icon: Search },
  { href: '/fuentes', label: 'Instituciones', icon: Compass },
];

const PROFILE_LINKS = [
  { href: '/perfil', label: 'Mis datos', icon: User },
  { href: '/perfil?tab=alertas', label: 'Mis alertas', icon: Bell },
  { href: '/perfil?tab=guardados', label: 'Mis guardados', icon: Bookmark },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const sync = () => setLoggedIn(Boolean(getCandidateToken()));
    sync();
    window.addEventListener(CANDIDATE_AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener(CANDIDATE_AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!profileRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  function handleProfileLinkClick(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    setProfileOpen(false);
    setOpen(false);
    if (pathname === '/perfil') {
      event.preventDefault();
      window.history.pushState(null, '', href);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }

  function handleLogout() {
    clearCandidateToken();
    setProfileOpen(false);
    setOpen(false);
    if (pathname.startsWith('/perfil')) {
      router.push('/');
    }
  }

  return (
    <nav className="fixed top-0 w-full z-50 bg-arena/80 backdrop-blur-md border-b border-tiza">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex items-center space-x-2">
            <Image
              src="/logo-icon.png"
              alt="EduScout"
              width={335}
              height={331}
              className="h-11 w-auto"
              priority
            />
            <span className="text-xl font-display font-bold text-azul tracking-tight">
              EduScout
            </span>
          </Link>

          <div className="hidden md:flex items-center space-x-1">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setProfileOpen(false)}
                aria-label={label}
                className="inline-flex items-center gap-1.5 text-sm text-piedra hover:text-azul transition-colors font-medium px-3 py-1.5 rounded-md hover:bg-tiza/30"
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}

            {loggedIn ? (
              <div className="relative ml-1" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  className="inline-flex items-center gap-1.5 text-sm text-piedra hover:text-azul transition-colors font-medium px-3 py-1.5 rounded-md hover:bg-tiza/30"
                >
                  <User className="w-4 h-4" />
                  Mi perfil
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 rounded-xl border border-tiza bg-white shadow-lg py-1.5"
                  >
                    {PROFILE_LINKS.map(({ href, label, icon: Icon }) => (
                      <Link
                        key={href}
                        role="menuitem"
                        href={href}
                        prefetch={false}
                        onClick={(e) => handleProfileLinkClick(e, href)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-azul hover:bg-tiza/40 transition-colors"
                      >
                        <Icon className="w-4 h-4 text-piedra" />
                        {label}
                      </Link>
                    ))}
                    <div className="my-1.5 border-t border-tiza" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/perfil"
                prefetch={false}
                className="inline-flex items-center gap-1.5 text-sm text-piedra hover:text-azul transition-colors font-medium px-3 py-1.5 rounded-md hover:bg-tiza/30 ml-1"
              >
                <LogIn className="w-4 h-4" />
                Iniciar sesión
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            className="flex items-center justify-center md:hidden p-2 rounded-lg text-azul hover:bg-tiza/40 transition-colors"
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-tiza bg-arena/95 backdrop-blur-md shadow-lg">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 space-y-1">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-azul rounded-lg hover:bg-tiza/40 transition-colors"
              >
                <Icon className="w-5 h-5 text-piedra" />
                {label}
              </Link>
            ))}

            {loggedIn ? (
              <div className="border-t border-tiza/70 mt-2 pt-2 space-y-1">
                <p className="px-3 pt-1 pb-1 text-xs font-semibold uppercase tracking-wide text-piedra">
                  Mi perfil
                </p>
                {PROFILE_LINKS.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    prefetch={false}
                    onClick={(e) => handleProfileLinkClick(e, href)}
                    className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-azul rounded-lg hover:bg-tiza/40 transition-colors"
                  >
                    <Icon className="w-5 h-5 text-piedra" />
                    {label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-sm font-medium text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <Link
                href="/perfil"
                prefetch={false}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-azul rounded-lg hover:bg-tiza/40 transition-colors border-t border-tiza/70 mt-2 pt-2.5"
              >
                <LogIn className="w-5 h-5 text-piedra" />
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
