import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';

interface LoginPageProps {
  configured: boolean;
  onAuthenticated: (session: { token: string; email: string }) => void;
  onGoogleSignIn: () => Promise<void>;
  externalError?: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  configured,
  onAuthenticated,
  onGoogleSignIn,
  externalError = '',
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [logoImgError, setLogoImgError] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Veuillez saisir votre e-mail et votre mot de passe.');
      return;
    }

    if (!configured && password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/auth/login' : '/api/auth/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        email?: string;
        error?: string;
      };

      if (!res.ok || !data.token || !data.email) {
        setErrorMsg(data.error || 'Échec de l’authentification.');
        return;
      }

      onAuthenticated({ token: data.token, email: data.email });
    } catch {
      setErrorMsg('Impossible de joindre le serveur d’authentification.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = errorMsg || externalError;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white/95 border border-slate-300 rounded-2xl overflow-hidden surface-3d grid grid-cols-1 md:grid-cols-12 items-stretch">
        {/* Left Studio Visual Panel */}
        <div className="md:col-span-6 bg-gradient-to-br from-sky-50 via-indigo-50/70 to-slate-100 border-b md:border-b-0 md:border-r border-slate-200 p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3">
            {!logoImgError ? (
              <img
                src="/src/assets/images/cost_ord_logo_1796287757286.jpg"
                alt="Logo 3D Cost - Ord Textile Chemise"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgError(true)}
                className="w-14 h-14 rounded-xl object-cover border border-slate-300 shadow-sm shrink-0 bg-white"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-indigo-700 text-white font-display font-bold text-lg flex items-center justify-center border border-indigo-800 shrink-0">
                C-O
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-xl font-bold tracking-tight text-slate-900">
                Cost - Ord
              </div>
              <p className="text-xs text-slate-600">
                Suivi Costing &amp; Ordering · Généalogie Textile
              </p>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-300/90 bg-slate-100 shadow-sm aspect-[16/9] w-full">
            {!bannerImgError ? (
              <img
                src="/src/assets/images/cost_ord_shirt_banner_1796287757693.jpg"
                alt="Atelier chemises et calcul Costing & Ordering 3D"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-sky-100 via-white to-indigo-100 flex items-center justify-center text-xs font-medium text-slate-600">
                Atelier Costing &amp; Ordering
              </div>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-800">
              Base quotidienne &amp; arbre Merchandising / Tech
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Centralisez vos fiches Costing et Ordering par semaine, pilotez vos consommations CU
              et retrouvez instantanément les équipes associées à chaque client.
            </p>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-center bg-white">
          <div className="space-y-1.5 mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="w-4 h-4" />
              <span>{configured ? 'Accès sécurisé' : 'Initialisation administrateur'}</span>
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              {configured ? 'Connexion à Cost - Ord' : 'Configurer l’accès Administrateur'}
            </h1>
            <p className="text-xs text-slate-500">
              {configured
                ? 'Entrez vos identifiants pour accéder au suivi quotidien.'
                : 'Définissez votre e-mail et mot de passe administrateur pour verrouiller l’application.'}
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="mb-4 p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
            >
              {displayError}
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
                  className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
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
                  autoComplete={configured ? 'current-password' : 'new-password'}
                  minLength={configured ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 pl-9 pr-10 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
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

            {!configured && (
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
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d disabled:opacity-60 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Vérification...'
                  : configured
                  ? 'Se connecter'
                  : 'Créer l’accès admin'}
              </span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="w-full h-9 inline-flex items-center justify-center gap-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-white btn-3d-light cursor-pointer"
            >
              <span>Connexion Google (Synchronisation Firestore)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
