import React, { useState } from 'react';
import { z } from 'zod';
import { spacing, colors } from '../design-tokens';

export interface FormInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  type?: 'text' | 'email' | 'tel' | 'date' | 'number' | 'password';
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  helpText?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
}

export function FormInput({
  label,
  value,
  onChange,
  error,
  required = false,
  type = 'text',
  placeholder,
  className = '',
  disabled = false,
  helpText,
  maxLength,
  minLength,
  pattern,
}: FormInputProps) {
  const [touched, setTouched] = useState(false);

  const handleBlur = () => setTouched(true);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const showError = touched && error;
  const inputId = `input-${label.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <div className={`mb-4 ${className}`}>
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      
      <div className="relative">
        <input
          id={inputId}
          type={type}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          minLength={minLength}
          pattern={pattern}
          className={`
            w-full px-3 py-2 border rounded-md shadow-sm
            focus:outline-none focus:ring-2 focus:ring-blue-500
            ${showError 
              ? 'border-red-300 focus:ring-red-500' 
              : 'border-gray-300 focus:ring-blue-500'
            }
            ${disabled ? 'bg-gray-100 cursor-not-allowed' : ''}
          `}
          required={required}
          aria-describedby={showError ? `${inputId}-error` : helpText ? `${inputId}-help` : undefined}
          aria-invalid={Boolean(showError)}
        />
      </div>
      
      {showError && (
        <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
      
      {helpText && !showError && (
        <p id={`${inputId}-help`} className="mt-1 text-sm text-gray-500">
          {helpText}
        </p>
      )}
    </div>
  );
}

// Enhanced form with validation
export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'date' | 'number' | 'password';
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  validation?: z.ZodType<any>;
}

export function useForm<T extends Record<string, any>>(
  initialValues: T,
  fields: FormField[],
  onSubmit: (values: T) => Promise<void> | void
) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateField = (name: string, value: any): string | undefined => {
    const field = fields.find(f => f.name === name);
    if (!field) return undefined;

    if (field.required && !value) {
      return `${field.label} is required`;
    }

    if (field.validation) {
      try {
        field.validation.parse(value);
      } catch (err) {
        if (err instanceof z.ZodError) {
          return err.issues[0]?.message;
        }
      }
    }

    return undefined;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    fields.forEach(field => {
      const error = validateField(field.name, values[field.name]);
      if (error) {
        newErrors[field.name] = error;
        isValid = false;
      }
    });

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      console.error('Form submission error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (name: string, value: string) => {
    setValues(prev => ({ ...prev, [name]: value }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  return {
    values,
    errors,
    isSubmitting,
    handleSubmit,
    handleInputChange,
    validateForm,
  };
}