import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export const AuthField: React.FC<AuthFieldProps> = ({ label, hint, type = 'text', ...props }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={secret && visible ? 'text' : type}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`h-[3.25rem] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base transition-shadow placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20 ${secret ? 'pr-14' : ''}`}
          {...props}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-slate-500 hover:text-slate-900"
          >
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
};

export const authPrimary =
  'flex h-[3.25rem] w-full items-center justify-center gap-2 rounded-full bg-emerald-600 font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60';

/** Supabase's messages, in words a person can act on. */
export function friendlyAuthError(message = ''): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them, or reset your password.";
  if (/email not confirmed/i.test(message)) return 'Confirm your email first. The link is in your inbox.';
  if (/already registered|already been registered/i.test(message)) return 'That email already has an account. Log in instead.';
  if (/rate limit|too many/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/fetch|network/i.test(message)) return "Can't reach the server. Check your connection and try again.";
  return message || "That didn't work. Try again.";
}
