import React from 'react';
import { Mail, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';

export default function EmailVerificationStep({ email, code, onChange, error, loading, resending, onVerify, onResend }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Mail className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold text-foreground">Verify your email</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-5">
        We sent a 6-digit sign-in code to <span className="font-medium text-foreground">{email}</span>. It expires in 10 minutes. If it does not arrive, check your spam folder and resend.
      </p>
      {error && <div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={(event) => { event.preventDefault(); if (/^\d{6}$/.test(code) && !loading && !resending) onVerify(); }}>
        <div className="flex justify-center mb-6">
          <InputOTP maxLength={6} value={code} onChange={(value) => onChange(value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoFocus autoComplete="one-time-code" disabled={loading || resending}>
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((index) => <InputOTPSlot key={index} index={index} />)}
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button type="submit" disabled={loading || resending || !/^\d{6}$/.test(code)} className="w-full h-11">
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Verifying...</> : 'Verify and finish setup'}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground mt-4">
        Didn't receive the code?{' '}
        <button onClick={onResend} disabled={loading || resending} className="text-primary font-medium hover:underline disabled:opacity-50" type="button">{resending ? 'Sending...' : 'Resend'}</button>
      </p>
    </div>
  );
}