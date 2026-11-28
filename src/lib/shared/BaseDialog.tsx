import React, { HTMLAttributes } from 'react';

export interface BaseDialogProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseDialog({ className = '', ...props }: BaseDialogProps) {
  return (
    <div
      className={`fixed left-0 right-0 top-0 z-50 mx-auto flex h-full max-w-lg items-center justify-center ${className}`}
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
}

export function BaseDialogContent({ className = '', children, ...props }: BaseDialogContentProps) {
  return (
    <div
      className={`fixed left-0 right-0 top-0 z-50 mx-auto flex h-full max-w-lg items-center justify-center ${className}`}
      {...props}
    >
      <div className="relative rounded-lg border bg-white p-6 shadow-lg">
        {children}
      </div>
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