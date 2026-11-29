import React, { HTMLAttributes } from 'react';
import { useDialogAccessibility } from '../use-dialog-accessibility';

export interface BaseDialogProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

/** Accessible modal backdrop shared by administrative confirmation/review flows. */
export function BaseDialog({ className = '', ...props }: BaseDialogProps) {
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 ${className}`}
      {...props}
    />
  );
}

export interface BaseDialogTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  className?: string;
  asChild?: boolean;
  children: React.ReactNode;
}

export function BaseDialogTrigger({ className = '', asChild = false, children, ...props }: BaseDialogTriggerProps) {
  return (
    <button
      type="button"
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}

export interface BaseDialogContentProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
  children: React.ReactNode;
  onClose: () => void;
}

export function BaseDialogContent({ className = '', children, onClose, ...props }: BaseDialogContentProps) {
  const dialogRef = useDialogAccessibility(true, onClose);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="registration-request-dialog-title"
      tabIndex={-1}
      className={`relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export interface BaseDialogHeaderProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseDialogHeader({ className = '', ...props }: BaseDialogHeaderProps) {
  return (
    <div
      className={`flex flex-col space-y-1.5 p-6 ${className}`}
      {...props}
    />
  );
}

export interface BaseDialogTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  className?: string;
}

export function BaseDialogTitle({ className = '', ...props }: BaseDialogTitleProps) {
  return (
    <h2
      id="registration-request-dialog-title"
      className={`text-lg font-semibold leading-none tracking-tight ${className}`}
      {...props}
    />
  );
}

export interface BaseDialogDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  className?: string;
}

export function BaseDialogDescription({ className = '', ...props }: BaseDialogDescriptionProps) {
  return (
    <p
      className={`text-sm text-gray-500 ${className}`}
      {...props}
    />
  );
}
