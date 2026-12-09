import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { useApiErrorMapper, useOtpVerificationFlow } from '@/hooks/useAuthActions';
import {
  RegisterFormValues,
  VerifyOtpFormValues,
  registerSchema,
  verifyOtpSchema,
} from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export const RegisterOtpPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const mapError = useApiErrorMapper();

  const [step, setStep] = useState<'REGISTER' | 'VERIFY'>('REGISTER');
  const [targetIdentifier, setTargetIdentifier] = useState<string>('');
  const [verifiedNotice, setVerifiedNotice] = useState<string | null>(null);

  const {
    serverError,
    setServerError,
    serverMessage,
    setServerMessage,
    secondsLeft,
    startCooldown,
    isCoolingDown,
    resendOtp,
  } = useOtpVerificationFlow();

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', mobile: '', password: '' },
  });

  const otpForm = useForm<VerifyOtpFormValues>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { otp: '' },
  });

  const onRegisterSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.register({
        fullName: values.fullName,
        email: values.email || undefined,
        mobile: values.mobile || undefined,
        password: values.password,
        preferredLanguage: i18n.language?.startsWith('ta') ? 'ta' : 'en',
      });
      const identifier = values.email ? values.email.trim() : values.mobile.trim();
      setTargetIdentifier(identifier);
      setServerMessage(t('auth.genericRegisterSuccess'));
      startCooldown(60);
      setStep('VERIFY');
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  const onVerifySubmit = async (values: VerifyOtpFormValues) => {
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.verifyOtp({
        identifier: targetIdentifier,
        otp: values.otp,
        purpose: 'SIGNUP',
      });
      setVerifiedNotice(t('auth.otpVerifiedSuccess'));
      window.setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-md rounded-lg border border-border bg-surface p-6 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight text-ink">
        {step === 'REGISTER' ? t('auth.registerTitle') : t('auth.verifyOtpTitle')}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        {step === 'REGISTER' ? t('auth.registerSubtitle') : t('auth.verifyOtpSubtitle')}
      </p>

      {serverError && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
        >
          {serverError}
        </div>
      )}

      {serverMessage && (
        <div
          role="status"
          className="mt-4 rounded-md border border-brand/35 bg-brand-soft p-3 text-sm font-medium text-brand"
        >
          {serverMessage}
        </div>
      )}

      {verifiedNotice && (
        <div
          role="status"
          className="mt-4 rounded-md border border-success/40 bg-success-bg p-3 text-sm font-medium text-success"
        >
          {verifiedNotice}
        </div>
      )}

      {step === 'REGISTER' ? (
        <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            id="fullName"
            type="text"
            label={t('auth.fullNameLabel')}
            placeholder={t('auth.fullNamePlaceholder')}
            error={
              registerForm.formState.errors.fullName?.message
                ? t(registerForm.formState.errors.fullName.message)
                : undefined
            }
            {...registerForm.register('fullName')}
          />

          <Input
            id="email"
            type="email"
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
            error={
              registerForm.formState.errors.email?.message
                ? t(registerForm.formState.errors.email.message)
                : undefined
            }
            {...registerForm.register('email')}
          />

          <Input
            id="mobile"
            type="tel"
            label={t('auth.mobileLabel')}
            placeholder={t('auth.mobilePlaceholder')}
            error={
              registerForm.formState.errors.mobile?.message
                ? t(registerForm.formState.errors.mobile.message)
                : undefined
            }
            {...registerForm.register('mobile')}
          />

          <Input
            id="reg-password"
            type="password"
            label={t('auth.passwordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            error={
              registerForm.formState.errors.password?.message
                ? t(registerForm.formState.errors.password.message)
                : undefined
            }
            {...registerForm.register('password')}
          />

          <Button
            type="submit"
            variant="primary"
            loading={registerForm.formState.isSubmitting}
            className="w-full"
          >
            {registerForm.formState.isSubmitting ? t('auth.sendingOtp') : t('auth.sendOtpButton')}
          </Button>
        </form>
      ) : (
        <form onSubmit={otpForm.handleSubmit(onVerifySubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            id="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            label={t('auth.otpLabel')}
            placeholder={t('auth.otpPlaceholder')}
            className="font-ticket tracking-widest"
            error={
              otpForm.formState.errors.otp?.message
                ? t(otpForm.formState.errors.otp.message)
                : undefined
            }
            {...otpForm.register('otp')}
          />

          <Button
            type="submit"
            variant="primary"
            loading={otpForm.formState.isSubmitting}
            className="w-full"
          >
            {otpForm.formState.isSubmitting ? t('auth.verifying') : t('auth.verifyButton')}
          </Button>

          <Button
            type="button"
            variant="secondary"
            data-testid="resend-otp-btn"
            disabled={isCoolingDown}
            onClick={() => resendOtp(targetIdentifier, 'SIGNUP')}
            className="w-full"
          >
            {isCoolingDown
              ? t('auth.resendCooldown', { seconds: secondsLeft })
              : t('auth.resendOtp')}
          </Button>

          {import.meta.env.DEV && (
            <p
              data-testid="dev-mailhog-hint"
              className="flex items-start gap-2 rounded-md border border-border bg-surface-muted/60 p-2.5 text-xs text-ink-muted"
            >
              <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <span>{t('auth.devMailhogHint')}</span>
            </p>
          )}
        </form>
      )}

      <div className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-muted">
        {t('auth.haveAccount')}{' '}
        <Link to="/login" className="font-semibold text-brand hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </div>
    </div>
  );
};
