import React, { FormHTMLAttributes, HTMLAttributes } from 'react';

export interface BaseFormProps extends FormHTMLAttributes<HTMLFormElement> {
  className?: string;
}

export function BaseForm({ className = '', ...props }: BaseFormProps) {
  return (
    <form
      className={`space-y-4 ${className}`}
      {...props}
    />
  );
}

export interface BaseFormControlProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseFormControl({ className = '', ...props }: BaseFormControlProps) {
  return (
    <div
      className={`flex flex-col space-y-1.5 ${className}`}
      {...props}
    />
  );
}

export interface BaseFormDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  className?: string;
}

export function BaseFormDescription({ className = '', ...props }: BaseFormDescriptionProps) {
  return (
    <p
      className={`text-sm text-gray-500 ${className}`}
      {...props}
    />
  );
}

export interface BaseFormItemProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseFormItem({ className = '', ...props }: BaseFormItemProps) {
  return (
    <div
      className={`space-y-2 ${className}`}
      {...props}
    />
  );
}

export interface BaseFormLabelProps extends HTMLAttributes<HTMLLabelElement> {
  className?: string;
  htmlFor?: string;
}

export function BaseFormLabel({ className = '', htmlFor, ...props }: BaseFormLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${className}`}
      {...props}
    />
  );
}

export interface BaseFormMessageProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseFormMessage({ className = '', ...props }: BaseFormMessageProps) {
  return (
    <p
      className={`text-sm font-medium text-red-500 ${className}`}
      {...props}
    />
  );
}