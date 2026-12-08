'use client';

import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#D9CCB6] bg-white p-4 shadow-xs sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-serif text-2xl tracking-tight text-[#293E35]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-[#5C4E43]">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'primary' | 'accent' | 'danger' | 'success';
}) {
  const toneStyles: Record<typeof tone, string> = {
    default: 'border-[#D9CCB6] bg-white text-[#293E35]',
    primary: 'border-[#293E35]/20 bg-[#293E35] text-[#F3EBDD]',
    accent: 'border-[#B79A67]/40 bg-[#F1E7D5] text-[#293E35]',
    danger: 'border-[#B43C2F]/30 bg-[#FBECE9] text-[#B43C2F]',
    success: 'border-[#246A46]/30 bg-[#E8F4ED] text-[#246A46]',
  };
  const labelColor = tone === 'primary' ? 'text-[#F3EBDD]/80' : 'text-[#5C4E43]';

  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${toneStyles[tone]}`}>
      <div className={`text-xs font-medium uppercase tracking-wider ${labelColor}`}>
        {label}
      </div>
      <div className="mt-1.5 text-xl font-bold tabular-nums sm:text-2xl">{value}</div>
      {hint && <div className={`mt-1 text-xs ${labelColor}`}>{hint}</div>}
    </div>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'primary';
}) {
  const styles: Record<typeof variant, string> = {
    neutral: 'bg-[#EAE0CE] text-[#293E35]',
    success: 'bg-[#E8F4ED] text-[#246A46]',
    warning: 'bg-[#FDF4E3] text-[#A66A14]',
    danger: 'bg-[#FBECE9] text-[#B43C2F]',
    primary: 'bg-[#293E35] text-[#F3EBDD]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants: Record<typeof variant, string> = {
    primary: 'bg-[#293E35] text-[#F3EBDD] hover:bg-[#1E2E27]',
    secondary: 'bg-[#B79A67] text-[#293E35] hover:bg-[#b5935c]',
    outline: 'border border-[#D9CCB6] bg-white text-[#293E35] hover:bg-[#EAE0CE]',
    danger: 'bg-[#B43C2F] text-white hover:bg-[#962f24]',
    ghost: 'bg-transparent text-[#293E35] hover:bg-[#EAE0CE]',
  };
  const sizes: Record<typeof size, string> = {
    sm: 'min-h-[40px] px-3 py-1.5 text-sm',
    md: 'min-h-[48px] px-4 py-2.5 text-base',
    lg: 'min-h-[52px] px-5 py-3 text-base',
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#293E35] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({
  label,
  hint,
  className = '',
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
}) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <label className="block text-base" htmlFor={inputId}>
      {label && <span className="mb-1 block text-sm font-medium text-[#293E35]">{label}</span>}
      <input
        id={inputId}
        className={`min-h-[48px] w-full rounded-xl border border-[#D9CCB6] bg-white px-3.5 py-2.5 text-base text-[#293E35] placeholder:text-[#5C4E43]/60 focus:border-[#293E35] focus:outline-none ${className}`}
        {...props}
      />
      {hint && <span className="mt-1 block text-xs text-[#5C4E43]">{hint}</span>}
    </label>
  );
}

export function Select({
  label,
  children,
  className = '',
  id,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
}) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <label className="block text-base" htmlFor={selectId}>
      {label && <span className="mb-1 block text-sm font-medium text-[#293E35]">{label}</span>}
      <select
        id={selectId}
        className={`min-h-[48px] w-full rounded-xl border border-[#D9CCB6] bg-white px-3.5 py-2.5 text-base text-[#293E35] focus:border-[#293E35] focus:outline-none ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}
