'use client';

import React from 'react';
import { Check, X } from 'lucide-react';

interface PasswordStrengthProps {
  password: string;
}

export function PasswordStrength({ password }: PasswordStrengthProps) {
  if (!password) return null;

  const requirements = [
    { label: 'At least 12 characters', met: password.length >= 12 },
    { label: 'Contains uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'Contains lowercase letter', met: /[a-z]/.test(password) },
    { label: 'Contains a number', met: /[0-9]/.test(password) },
    {
      label: 'Contains special symbol',
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];

  const score = requirements.filter((r) => r.met).length;

  const getStrengthBar = () => {
    if (score <= 1) return { width: '20%', color: 'bg-rose-500', text: 'Weak' };
    if (score <= 3)
      return { width: '60%', color: 'bg-amber-500', text: 'Moderate' };
    if (score === 4)
      return { width: '80%', color: 'bg-emerald-500', text: 'Strong' };
    return { width: '100%', color: 'bg-indigo-500', text: 'Very Strong' };
  };

  const strength = getStrengthBar();

  return (
    <div className="w-full space-y-2 pt-1 animate-neu-enter">
      {/* Visual meter bar */}
      <div className="flex items-center justify-between text-xs text-neu-muted">
        <span>Password strength</span>
        <span className="font-semibold text-neu-text">{strength.text}</span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-neu-card shadow-neu-inset overflow-hidden">
        <div
          className={`h-full transition-all duration-300 rounded-full ${strength.color}`}
          style={{ width: strength.width }}
        />
      </div>

      {/* Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1.5">
        {requirements.map((req, i) => (
          <div
            key={i}
            className={`flex items-center gap-1.5 text-xs transition-colors duration-200 ${
              req.met ? 'text-emerald-500 font-medium' : 'text-neu-muted/70'
            }`}
          >
            {req.met ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <X className="w-3.5 h-3.5 shrink-0 opacity-40" />
            )}
            <span>{req.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
