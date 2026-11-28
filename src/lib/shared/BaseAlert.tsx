import React, { HTMLAttributes } from 'react';

export interface BaseAlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'destructive';
  className?: string;
}

export function BaseAlert({ variant = 'default', className = '', ...props }: BaseAlertProps) {
  const baseClasses = 'relative w-full rounded-lg border p-4';
  
  const variantClasses = {
    default: 'border-gray-200 bg-gray-50 text-gray-900',
    destructive: 'border-red-200 bg-red-50 text-red-900',
  };

  return (
    <div
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
}

export interface BaseAlertDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  className?: string;
}

export function BaseAlertDescription({ className = '', ...props }: BaseAlertDescriptionProps) {
  return (
    <p
      className={`text-sm ${className}`}
      {...props}
    />
  );
}