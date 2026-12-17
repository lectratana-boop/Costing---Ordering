import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import {
  mapFirebaseAuthErrorMessage,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
} from '../firebase';

interface LoginPageProps {
  configured: boolean;
  backendAvailable: boolean;
  onAuthenticated: (session: { token: string; email: string }) => void;
  onGoogleSignIn: () => Promise<void>;
  externalError?: string;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'La connexion par E-mail/Mot de passe n’est pas encore activée dans Firebase Console (Authentication → Sign-in method → E-mail/Mot de passe). Utilisez « Connexion Google » ci-dessous ou activez ce fournisseur.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou mot de passe incorrect. Si aucun compte e-mail n’a encore été créé sur cet hébergement, passez en mode « Créer un compte » ou utilisez « Connexion Google ».';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail. Passez en mode « Connexion ».';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return 'Adresse e-mail invalide.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    default:
      return err instanceof Error ? err.message : 'Échec de l’authentification Firebase.';
  }
}

export const LoginPage: React.FC<LoginPageProps> = ({
  configured,
  backendAvailable,
  onAuthenticated,
  onGoogleSignIn,
  externalError = '',
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firebaseSignUpMode, setFirebaseSignUpMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [resetNotice, setResetNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);

  const isClaimOrRegister = backendAvailable ? !configured : firebaseSignUpMode;

  const isOperationNotAllowed = (err: unknown): boolean =>
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    String((err as { code?: unknown }).code) === 'auth/operation-not-allowed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNeedsEmailProviderSetup(false);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Veuillez saisir votre e-mail et votre mot de passe.');
      return;
    }

    if (isClaimOrRegister && password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      if (backendAvailable) {
        const endpoint = configured ? '/api/auth/login' : '/api/auth/claim';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });

        const contentType = res.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');
        const data = isJson
          ? ((await res.json().catch(() => ({}))) as {
              token?: string;
              email?: string;
              error?: string;
            })
          : {};

        if (res.ok && data.token && data.email) {
          onAuthenticated({ token: data.token, email: data.email });
          return;
        }

        // Fallback to Firebase Auth if server endpoint is unavailable or user uses a Firebase Email/Password account
        if (!isJson || res.status === 404 || res.status === 405 || res.status === 401) {
          try {
            await signInWithEmail(cleanEmail, password);
            return;
          } catch (fbErr) {
            if (isJson && data.error) {
              setErrorMsg(
                res.status === 401
                  ? `${data.error} Vérifiez les variables ADMIN_EMAIL / ADMIN_PASSCODE dans Settings → Secrets, ou utilisez « Connexion Google ».`
                  : data.error
              );
              return;
            }
            if (isOperationNotAllowed(fbErr)) setNeedsEmailProviderSetup(true);
            setErrorMsg(mapFirebaseAuthError(fbErr));
            return;
          }
        }

        setErrorMsg(data.error || `Erreur serveur (${res.status}) lors de l’authentification.`);
        return;
      }

      // Static / Serverless deployment (e.g. Vercel / static dist): authenticate via Firebase Auth
      if (firebaseSignUpMode) {
        await registerWithEmail(cleanEmail, password);
      } else {
        await signInWithEmail(cleanEmail, password);
      }
    } catch (err) {
      if (isOperationNotAllowed(err)) setNeedsEmailProviderSetup(true);
      setErrorMsg(
        backendAvailable
          ? 'Impossible de joindre le serveur d’authentification.'
          : mapFirebaseAuthError(err)
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setResetNotice('');
    setNeedsEmailProviderSetup(false);
    setGoogleSubmitting(true);
    try {
      await onGoogleSignIn();
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setResetNotice('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Saisissez d’abord votre adresse e-mail ci-dessus, puis cliquez sur « Mot de passe oublié ? ».');
      return;
    }
    try {
      await sendPasswordReset(cleanEmail);
      setResetNotice(
        `Un e-mail de réinitialisation a été envoyé à ${cleanEmail} (vérifiez aussi vos spams).`
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthErrorMessage(err));
    }
  };

  const displayError = errorMsg || externalError;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white/95 border border-slate-200/90 rounded-2xl overflow-hidden surface-3d grid grid-cols-1 md:grid-cols-12 items-stretch">
        {/* Left Studio Visual Panel — Dark Blue 3D SaaS */}
        <div className="md:col-span-6 sidebar-3d-bg border-b md:border-b-0 md:border-r border-blue-900/60 p-6 flex flex-col justify-between gap-5 text-white">
          <div className="flex items-center gap-3">
            {!logoImgError ? (
              <img
                src="/src/assets/images/cost_ord_logo_1796287757286.jpg"
                alt="Logo 3D Cost - Ord Textile Chemise"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgError(true)}
                className="w-14 h-14 rounded-2xl object-cover border border-white/25 shadow-lg shrink-0 bg-white"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-700 text-white font-display font-bold text-lg flex items-center justify-center border border-blue-400/50 shadow-lg shrink-0">
                C-O
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-xl font-bold tracking-tight text-white">
                Cost - Ord
              </div>
              <p className="text-xs text-blue-200">
                Suivi Costing &amp; Ordering · Généalogie Textile
              </p>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-white/20 bg-blue-950/60 shadow-[0_14px_28px_-12px_rgba(2,6,23,0.75)] aspect-[16/9] w-full">
            {!bannerImgError ? (
              <img
                src="/src/assets/images/cost_ord_shirt_banner_1796287757693.jpg"
                alt="Atelier chemises et calcul Costing & Ordering 3D"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 flex items-center justify-center text-xs font-medium text-blue-100">
                Atelier Costing &amp; Ordering
              </div>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-white">
              Base quotidienne &amp; arbre Merchandising / Tech
            </p>
            <p className="text-[11px] text-blue-100/80 leading-relaxed">
              Centralisez vos fiches Costing et Ordering par semaine, pilotez vos consommations CU
              et retrouvez instantanément les équipes associées à chaque client.
            </p>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-center bg-white">
          <div className="space-y-1.5 mb-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {!backendAvailable
                  ? firebaseSignUpMode
                    ? 'Création de compte'
                    : 'Accès sécurisé Firebase'
                  : configured
                  ? 'Accès sécurisé'
                  : 'Initialisation administrateur'}
              </span>
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              {!backendAvailable
                ? firebaseSignUpMode
                  ? 'Créer votre accès Cost - Ord'
                  : 'Connexion à Cost - Ord'
                : configured
                ? 'Connexion à Cost - Ord'
                : 'Configurer l’accès Administrateur'}
            </h1>
            <p className="text-xs text-slate-500">
              {isClaimOrRegister
                ? 'Définissez votre e-mail et mot de passe pour accéder à l’application.'
                : 'Entrez vos identifiants pour accéder au suivi quotidien.'}
            </p>
          </div>

          {resetNotice && (
            <div
              role="status"
              className="mb-4 p-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg leading-relaxed"
            >
              {resetNotice}
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="mb-4 p-3 text-xs font-medium text-rose-900 bg-rose-50 border border-rose-200 rounded-lg leading-relaxed space-y-2"
            >
              <p>{displayError}</p>
              {needsEmailProviderSetup && (
                <div className="pt-1.5 border-t border-rose-200 space-y-1 text-[11px] text-rose-800 font-normal">
                  <p className="font-semibold">Étapes d’activation (10 secondes) :</p>
                  <ol className="list-decimal list-inside space-y-0.5">
                    <li>
                      Ouvrez{' '}
                      <a
                        href="https://console.firebase.google.com/project/useful-upgrade-sn56p/authentication/providers"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline text-indigo-700 hover:text-indigo-900"
                      >
                        Firebase Console → Sign-in method
                      </a>
                      .
                    </li>
                    <li>
                      Cliquez sur <strong>Ajouter un fournisseur → E-mail/Mot de passe → Activer</strong>.
                    </li>
                    <li>
                      Cliquez ensuite sur « Première connexion sur cet hébergement ? Créer votre accès » ci-dessous, ou connectez-vous via <strong>Connexion Google</strong>.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@domaine.com"
                  className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isClaimOrRegister ? 'new-password' : 'current-password'}
                  minLength={isClaimOrRegister ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 pl-9 pr-10 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isClaimOrRegister && (
              <div>
                <label
                  htmlFor="login-password-confirm"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-xl btn-3d-electric disabled:opacity-60 cursor-pointer"
            >
              {isClaimOrRegister ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>
                {submitting
                  ? 'Vérification...'
                  : isClaimOrRegister
                  ? backendAvailable
                    ? 'Créer l’accès admin'
                    : 'Créer le compte'
                  : 'Se connecter'}
              </span>
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {!backendAvailable ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setResetNotice('');
                  setFirebaseSignUpMode((prev) => !prev);
                }}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                {firebaseSignUpMode
                  ? 'Déjà un compte ? Se connecter'
                  : 'Première connexion sur cet hébergement ? Créer votre accès'}
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs font-medium text-slate-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Mot de passe oublié ?
            </button>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
            <button
              type="button"
              disabled={googleSubmitting}
              onClick={handleGoogleClick}
              className="w-full h-9 inline-flex items-center justify-center gap-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-xl hover:bg-white btn-3d-light disabled:opacity-60 cursor-pointer"
            >
              <span>
                {googleSubmitting
                  ? 'Ouverture de Google...'
                  : 'Connexion Google (Synchronisation Firestore)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
