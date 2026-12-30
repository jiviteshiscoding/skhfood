import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Loader2, MailCheck, X } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { authService } from '../../services/authService';
import type { StakeholderRole } from '../../types';
import { ROLES } from '../../lib/roles';
import { toast } from '../../lib/toast';
import { ModalOverlay } from '../common/ModalOverlay';
import { FarmTracerLogo } from '../brand/FarmTracerLogo';
import { AuthField, authPrimary, friendlyAuthError } from './AuthField';

type View = 'login' | 'demo' | 'forgot' | 'sent' | 'newPassword';

const HEADINGS: Record<View, { title: string; text: string }> = {
  login: { title: 'Welcome back', text: 'Log in to your workspace.' },
  demo: { title: 'Try a demo', text: 'Pick a role to step inside. No password needed.' },
  forgot: { title: 'Reset your password', text: "We'll email you a link to choose a new one." },
  sent: { title: 'Check your email', text: 'If that address has an account, a reset link is on its way.' },
  newPassword: { title: 'Choose a new password', text: "You'll stay logged in on this device." },
};

export const StakeholderLoginModal: React.FC = () => {
  const { setLoginModalOpen, loginAsRole, loginWithCredentials, setRegisterModalOpen, isRecovering, finishRecovery } = useAuthRole();
  const [view, setView] = useState<View>(isRecovering ? 'newPassword' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<StakeholderRole | 'form' | null>(null);
  const [error, setError] = useState('');

  const go = (next: View) => {
    setView(next);
    setError('');
  };
  const close = () => {
    if (isRecovering) finishRecovery();
    setLoginModalOpen(false);
  };

  const run = async (who: StakeholderRole | 'form', action: () => Promise<{ success: boolean; error?: string }>, done?: () => void) => {
    setBusy(who);
    setError('');
    const result = await action().catch((e: Error) => ({ success: false, error: e.message }));
    setBusy(null);
    if (result.success) done?.();
    else setError(friendlyAuthError(result.error));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (view === 'login') void run('form', () => loginWithCredentials(email.trim(), password));
    if (view === 'forgot')
      void run('form', async () => {
        const { error: failed } = await authService.resetPassword(email.trim());
        return { success: !failed, error: failed?.message };
      }, () => go('sent'));
    if (view === 'newPassword')
      void run('form', async () => {
        const { error: failed } = await authService.updatePassword(password);
        return { success: !failed, error: failed?.message };
      }, () => {
        toast.success('Your password is changed.');
        close();
      });
  };

  const { title, text } = HEADINGS[view];
  const back = view === 'demo' || view === 'forgot' || view === 'sent';

  return (
    <ModalOverlay id="stakeholder-login-modal" aria-labelledby="stakeholder-login-modal-title" onClose={close}>
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-6">
          {back ? (
            <button onClick={() => go('login')} className="-ml-2 flex h-11 items-center gap-2 rounded-full px-3 text-sm hover:bg-slate-100">
              <ArrowLeft className="size-4" />
              Back to login
            </button>
          ) : (
            <FarmTracerLogo variant="compact" size="sm" />
          )}
          <button onClick={close} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-7 sm:pb-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={{ opacity: 0, x: view === 'login' ? -28 : 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: view === 'login' ? 28 : -28 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <h2 id="stakeholder-login-modal-title" className="text-3xl font-normal tracking-[-0.03em]">
                {title}
              </h2>
              <p className="mt-1.5 text-slate-600">{text}</p>

              {error && (
                <p role="alert" className="mt-5 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  {error}
                </p>
              )}

              {(view === 'login' || view === 'forgot' || view === 'newPassword') && (
                <form onSubmit={submit} className="mt-6 space-y-4">
                  {view !== 'newPassword' && (
                    <AuthField label="Email" type="email" name="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
                  )}
                  {view === 'login' && (
                    <div>
                      <AuthField label="Password" type="password" name="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                      <button type="button" onClick={() => go('forgot')} className="mt-1 h-10 text-sm text-emerald-700 underline decoration-emerald-700/30 underline-offset-4">
                        Forgot password?
                      </button>
                    </div>
                  )}
                  {view === 'newPassword' && (
                    <AuthField label="New password" type="password" required autoFocus minLength={8} autoComplete="new-password" hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
                  )}
                  <button id="credential-login-submit" disabled={busy !== null} className={authPrimary}>
                    {busy === 'form' && <Loader2 className="size-5 animate-spin" />}
                    {view === 'login' ? 'Log in' : view === 'forgot' ? 'Email me a link' : 'Save password'}
                  </button>
                </form>
              )}

              {view === 'login' && (
                <>
                  <button onClick={() => go('demo')} className="group mt-6 flex w-full items-center gap-4 rounded-3xl bg-sun-100 p-4 text-left transition-colors hover:bg-sun-300">
                    <span className="flex -space-x-2.5">
                      {ROLES.slice(0, 3).map(({ role, icon: Icon }) => (
                        <span key={role} className="grid size-10 place-items-center rounded-full border-2 border-sun-100 bg-white">
                          <Icon className="size-4" />
                        </span>
                      ))}
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">Just looking?</span>
                      <span className="block text-sm text-slate-700">Try a demo account</span>
                    </span>
                    <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                  </button>
                  <p className="mt-6 text-center text-sm text-slate-600">
                    New here?{' '}
                    <button
                      onClick={() => {
                        setLoginModalOpen(false);
                        setRegisterModalOpen(true);
                      }}
                      className="font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-4"
                    >
                      Create an account
                    </button>
                  </p>
                </>
              )}

              {view === 'demo' && (
                <div className="mt-6 grid grid-cols-2 gap-2">
                  {ROLES.map(({ role, title: name, icon: Icon }) => (
                    <button
                      key={role}
                      id={`demo-role-select-${role.toLowerCase()}`}
                      disabled={busy !== null}
                      onClick={() => run(role, () => loginAsRole(role))}
                      className="flex min-h-[4.5rem] items-center gap-3 rounded-2xl bg-slate-100 px-3.5 text-left text-sm font-medium leading-tight transition-colors hover:bg-sun-300 disabled:opacity-60"
                    >
                      {busy === role ? <Loader2 className="size-5 shrink-0 animate-spin" /> : <Icon className="size-5 shrink-0 text-emerald-700" />}
                      {name}
                    </button>
                  ))}
                </div>
              )}

              {view === 'sent' && (
                <div className="mt-8 grid place-items-center rounded-3xl bg-slate-100 py-10">
                  <MailCheck className="size-12 text-emerald-700" />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </ModalOverlay>
  );
};
