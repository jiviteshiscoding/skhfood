import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Loader2, X } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { OrganizationOption, authService } from '../../services/authService';
import type { StakeholderRole } from '../../types';
import { ROLES } from '../../lib/roles';
import type { Place } from '../../lib/places';
import { ModalOverlay } from '../common/ModalOverlay';
import { PlacePicker } from '../common/PlacePicker';
import { FarmTracerLogo } from '../brand/FarmTracerLogo';
import { AuthField, authPrimary, friendlyAuthError } from './AuthField';

// Regulators and admins can recall food and change records, so nobody can hand themselves those roles.
const OPEN_ROLES = ROLES.filter(({ role }) => role !== 'AUTHORITY' && role !== 'ADMIN');

/** Organisation types that fit each role; the rest stay out of the list. */
const FITS: Partial<Record<StakeholderRole, string[]>> = {
  FARMER: ['FARM', 'FARMER', 'FPO'],
  PROCESSOR: ['PROCESSOR', 'FACTORY', 'MANUFACTURER'],
  TRANSPORTER: ['TRANSPORTER', 'DISTRIBUTOR'],
};

export const RegisterModal: React.FC = () => {
  const { setRegisterModalOpen, registerUser, setLoginModalOpen } = useAuthRole();
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<StakeholderRole>('FARMER');
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [orgId, setOrgId] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [place, setPlace] = useState<Place>({ label: '' });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    authService.fetchOrganizations().then(setOrganizations);
  }, []);

  const matching = organizations.filter((o) => (FITS[role] ?? [role]).includes(o.type));
  const creating = orgId === 'new' || matching.length === 0;
  const close = () => setRegisterModalOpen(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    setBusy(true);
    setError('');
    const result = await registerUser({
      email: email.trim(),
      password,
      fullName: name.trim(),
      role,
      organizationId: creating ? undefined : orgId,
      newOrganizationName: creating ? newOrg.trim() : undefined,
      location: creating ? place.label : undefined,
      language: 'en',
    });
    setBusy(false);
    if (!result.success) setError(friendlyAuthError(result.error));
  };

  return (
    <ModalOverlay id="stakeholder-register-modal" aria-labelledby="register-modal-title" onClose={close}>
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-6">
          {step === 2 ? (
            <button onClick={() => setStep(1)} className="-ml-2 flex h-11 items-center gap-2 rounded-full px-3 text-sm hover:bg-slate-100">
              <ArrowLeft className="size-4" />
              Back
            </button>
          ) : (
            <FarmTracerLogo variant="compact" size="sm" />
          )}
          <button id="close-register-modal-btn" onClick={close} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={submit} className="overflow-y-auto px-5 pb-6 pt-5 sm:px-7 sm:pb-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: step === 1 ? -28 : 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <p className="text-sm text-slate-600">Step {step} of 2</p>
              <h2 id="register-modal-title" className="mt-1 text-3xl font-normal tracking-[-0.03em]">
                {step === 1 ? 'What do you do?' : 'Your details'}
              </h2>

              {error && (
                <p role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  {error}
                </p>
              )}

              {step === 1 ? (
                <>
                  <div className="mt-6 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Your role">
                    {OPEN_ROLES.map(({ role: r, title, icon: Icon }) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={role === r}
                        onClick={() => {
                          setRole(r);
                          setOrgId('');
                        }}
                        className={`flex min-h-[4.5rem] items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-medium leading-tight transition-colors ${
                          role === r ? 'bg-sun-300 ring-2 ring-slate-900' : 'bg-slate-100 hover:bg-sun-100'
                        }`}
                      >
                        <Icon className="size-5 shrink-0" />
                        {title}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-slate-600">Regulator and admin accounts are set up by the FarmTracer team.</p>
                </>
              ) : (
                <div className="mt-6 space-y-4">
                  <AuthField label="Full name" name="name" required autoFocus autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  <AuthField label="Email" type="email" name="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <AuthField label="Password" type="password" name="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
                  {matching.length > 0 && (
                    <label className="block text-sm font-medium">
                      Organisation
                      <select
                        required
                        value={orgId}
                        onChange={(e) => setOrgId(e.target.value)}
                        className="mt-1.5 h-[3.25rem] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-normal focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
                      >
                        <option value="" disabled>
                          Choose one
                        </option>
                        {matching.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                            {o.city ? `, ${o.city}` : ''}
                          </option>
                        ))}
                        <option value="new">Mine isn't listed</option>
                      </select>
                    </label>
                  )}
                  {creating && (
                    <>
                      <AuthField label="Organisation name" required value={newOrg} onChange={(e) => setNewOrg(e.target.value)} />
                      <PlacePicker label="Where is it?" value={place} onChange={setPlace} />
                    </>
                  )}
                </div>
              )}

              <button id="submit-register-btn" disabled={busy} className={`${authPrimary} mt-7`}>
                {busy && <Loader2 className="size-5 animate-spin" />}
                {step === 1 ? 'Continue' : 'Create account'}
                {step === 1 && <ArrowRight className="size-5" />}
              </button>
              {step === 1 && (
                <p className="mt-5 text-center text-sm text-slate-600">
                  Have an account?{' '}
                  <button
                    id="switch-to-login-btn"
                    type="button"
                    onClick={() => {
                      close();
                      setLoginModalOpen(true);
                    }}
                    className="font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-4"
                  >
                    Log in
                  </button>
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </form>
      </div>
    </ModalOverlay>
  );
};
