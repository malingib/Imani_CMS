import React, { HTMLAttributes } from 'react';

export interface BaseCardProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseCard({ className = '', ...props }: BaseCardProps) {
  return (
    <div
      className={`rounded-lg border bg-white text-gray-950 shadow-sm ${className}`}
      {...props}
    />
  );
}

export interface BaseCardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseCardHeader({ className = '', ...props }: BaseCardHeaderProps) {
  return (
    <div
      className={`flex flex-col space-y-1.5 p-6 ${className}`}
      {...props}
    />
  );
}

export interface BaseCardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  className?: string;
}

export function BaseCardTitle({ className = '', ...props }: BaseCardTitleProps) {
  return (
    <h3
      className={`text-2xl font-semibold leading-none tracking-tight ${className}`}
      {...props}
    />
  );
}

export interface BaseCardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  className?: string;
}

export function BaseCardDescription({ className = '', ...props }: BaseCardDescriptionProps) {
  return (
    <p
      className={`text-sm text-gray-500 ${className}`}
      {...props}
    />
  );
}

export interface BaseCardContentProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function BaseCardContent({ className = '', ...props }: BaseCardContentProps) {
  return (
    <div
      className={`p-6 pt-0 ${className}`}
      {...props}
    />
  );
}