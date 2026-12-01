import React from 'react';
import { Button as HeroButton } from '@heroui/react';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'ghost' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[#173b3a] text-white hover:bg-[#102d2d]',
  secondary: 'bg-[#e8f0ee] text-[#173b3a] hover:bg-[#d2e1dd]',
  success: 'bg-[#16806d] text-white hover:bg-[#116957]',
  warning: 'bg-[#b58a45] text-white hover:bg-[#8d682f]',
  error: 'bg-[#b42318] text-white hover:bg-[#912018]',
  ghost: 'bg-transparent text-[#173b3a] hover:bg-[#f5f8f7]',
  link: 'bg-transparent text-[#173b3a] underline-offset-4 hover:bg-[#e8f0ee] hover:underline',
};

const heroVariants: Record<ButtonVariant, 'primary' | 'secondary' | 'tertiary' | 'danger'> = {
  primary: 'primary',
  secondary: 'secondary',
  success: 'secondary',
  warning: 'secondary',
  error: 'danger',
  ghost: 'tertiary',
  link: 'tertiary',
};

export function BaseButton({
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  children,
  onClick,
  type = 'button',
  className = '',
  leftIcon,
  rightIcon,
}: BaseButtonProps) {
  return (
    <HeroButton
      className={[
        'rounded-lg font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2',
        variantClasses[variant],
        size === 'xl' ? 'h-12 px-8 text-base' : '',
        fullWidth ? 'w-full' : '',
        className,
      ].filter(Boolean).join(' ')}
      variant={heroVariants[variant]}
      size={size === 'xl' ? 'lg' : size}
      isDisabled={disabled}
      isPending={loading}
      onPress={onClick}
      type={type}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <span className="inline-flex items-center justify-center gap-2">
          <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span>Loading...</span>
        </span>
      ) : (
        <>
          {leftIcon && <span className="inline-flex items-center">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="inline-flex items-center">{rightIcon}</span>}
        </>
      )}
    </HeroButton>
  );
}
