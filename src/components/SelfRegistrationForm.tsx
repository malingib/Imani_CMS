import React, { useState } from 'react';
import * as z from 'zod';
import { BaseButton } from '../lib/shared/BaseButton';
import { BaseInput } from '../lib/shared/BaseInput';
import { BaseTextarea } from '../lib/shared/BaseTextarea';
import {
  BaseCard,
  BaseCardContent,
  BaseCardDescription,
  BaseCardHeader,
  BaseCardTitle,
} from '../lib/shared/BaseCard';
import { BaseAlert, BaseAlertDescription } from '../lib/shared/BaseAlert';
import { Loader2 } from 'lucide-react';
import { createRegistrationRequest } from '../lib/self-registration-service';
import { sendInviteEmail } from '../lib/emailService';

const formSchema = z.object({
  email: z.string().email({
    message: 'Please enter a valid email address.',
  }),
  firstName: z.string().min(2, {
    message: 'First name must be at least 2 characters.',
  }),
  lastName: z.string().min(2, {
    message: 'Last name must be at least 2 characters.',
  }),
  phone: z.string().optional(),
  churchName: z.string().min(2, {
    message: 'Church name must be at least 2 characters.',
  }),
  role: z.string().min(2, {
    message: 'Please specify your role.',
  }),
  message: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

const emptyValues: FormValues = {
  email: '',
  firstName: '',
  lastName: '',
  phone: '',
  churchName: '',
  role: '',
  message: '',
};

interface SelfRegistrationFormProps {
  onSuccess?: () => void;
}

export function SelfRegistrationForm({ onSuccess }: SelfRegistrationFormProps) {
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (field: keyof FormValues) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = formSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof FormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormValues;
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      // Create registration request
      const registrationRequest = await createRegistrationRequest({
        email: parsed.data.email,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        phone: parsed.data.phone,
        churchName: parsed.data.churchName,
        role: parsed.data.role,
        message: parsed.data.message,
      });

      // Send invitation email (this will use SMTP with EmailJS fallback)
      const inviteLink = `${window.location.origin}/invite/${registrationRequest.id}`;
      const emailResult = await sendInviteEmail({
        to_email: parsed.data.email,
        token: registrationRequest.id,
        church_name: parsed.data.churchName,
        role: parsed.data.role,
        invite_link: inviteLink,
      });

      if (!emailResult.success) {
        throw new Error('Failed to send invitation email: ' + emailResult.error);
      }

      setIsSuccess(true);
      setValues(emptyValues);
      onSuccess?.();
    } catch (err) {
      console.error('Registration error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred during registration.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isSuccess) {
    return (
      <BaseCard className="w-full max-w-md mx-auto">
        <BaseCardHeader>
          <BaseCardTitle className="text-center text-green-600">Registration Successful!</BaseCardTitle>
        </BaseCardHeader>
        <BaseCardContent>
          <div className="text-center space-y-4">
            <p>Thank you for your registration request.</p>
            <p>We've sent an invitation email to {values.email}.</p>
            <p>Please check your inbox and follow the instructions to complete your registration.</p>
            <BaseButton
              onClick={() => {
                setIsSuccess(false);
                setValues(emptyValues);
              }}
              variant="secondary"
            >
              Register Another Account
            </BaseButton>
          </div>
        </BaseCardContent>
      </BaseCard>
    );
  }

  return (
    <BaseCard className="w-full max-w-md mx-auto">
      <BaseCardHeader>
        <BaseCardTitle>Church Registration</BaseCardTitle>
        <BaseCardDescription>
          Request access to join a church on Imani CMS
        </BaseCardDescription>
      </BaseCardHeader>
      <BaseCardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && (
            <BaseAlert variant="destructive">
              <BaseAlertDescription>{error}</BaseAlertDescription>
            </BaseAlert>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="firstName">First Name</label>
            <BaseInput id="firstName" placeholder="John" value={values.firstName} onChange={setField('firstName')} />
            {errors.firstName && <p className="text-sm font-medium text-red-500">{errors.firstName}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="lastName">Last Name</label>
            <BaseInput id="lastName" placeholder="Doe" value={values.lastName} onChange={setField('lastName')} />
            {errors.lastName && <p className="text-sm font-medium text-red-500">{errors.lastName}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="email">Email</label>
            <BaseInput id="email" type="email" placeholder="john@example.com" value={values.email} onChange={setField('email')} />
            {errors.email && <p className="text-sm font-medium text-red-500">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="phone">Phone (Optional)</label>
            <BaseInput id="phone" placeholder="+254712345678" value={values.phone} onChange={setField('phone')} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="churchName">Church Name</label>
            <BaseInput id="churchName" placeholder="Your Church Name" value={values.churchName} onChange={setField('churchName')} />
            {errors.churchName && <p className="text-sm font-medium text-red-500">{errors.churchName}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="role">Role</label>
            <BaseInput id="role" placeholder="e.g., Pastor, Admin, Member" value={values.role} onChange={setField('role')} />
            {errors.role && <p className="text-sm font-medium text-red-500">{errors.role}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none" htmlFor="message">Message (Optional)</label>
            <BaseTextarea
              id="message"
              placeholder="Any additional information..."
              className="resize-none"
              value={values.message}
              onChange={setField('message')}
            />
          </div>

          <BaseButton
            type="submit"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              'Request Access'
            )}
          </BaseButton>
        </form>
      </BaseCardContent>
    </BaseCard>
  );
}


export default SelfRegistrationForm;
