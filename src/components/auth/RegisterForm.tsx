import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import api from '../../lib/api';

// ═══════════════════════════════════════
// VALIDACIÓN CON ZOD
// ═══════════════════════════════════════

const registerSchema = z.object({
  fullName: z
    .string()
    .min(1, 'El nombre es requerido')
    .min(3, 'Mínimo 3 caracteres'),
  email: z
    .string()
    .min(1, 'El email es requerido')
    .email('Formato de email inválido'),
  password: z
    .string()
    .min(1, 'La contraseña es requerida')
    .min(8, 'Mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Debe tener al menos una mayúscula')
    .regex(/[0-9]/, 'Debe tener al menos un número')
    .regex(/[^A-Za-z0-9]/, 'Debe tener al menos un carácter especial'),
  confirmPassword: z
    .string()
    .min(1, 'Confirma tu contraseña'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Las contraseñas no coinciden',
  path: ['confirmPassword'],
});

type RegisterFormData = z.infer<typeof registerSchema>;

// ═══════════════════════════════════════
// PROPS
// ═══════════════════════════════════════

interface RegisterFormProps {
  recaptchaSiteKey: string;
}

// ═══════════════════════════════════════
// INDICADOR DE FORTALEZA DE CONTRASEÑA
// ═══════════════════════════════════════

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: 'Mínimo 8 caracteres', valid: password.length >= 8 },
    { label: 'Una mayúscula',        valid: /[A-Z]/.test(password) },
    { label: 'Un número',            valid: /[0-9]/.test(password) },
    { label: 'Un carácter especial', valid: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = checks.filter((c) => c.valid).length;

  const strengthLabel = ['', 'DÉBIL', 'REGULAR', 'BUENA', 'FUERTE'][score];
  const strengthColor = [
    '',
    'var(--color-cyber-red)',
    '#f59e0b',
    'var(--color-cyber-cyan)',
    'var(--color-matrix-green)',
  ][score];

  if (!password) return null;

  return (
    <div className="mt-2 space-y-2">
      {/* Barra de fortaleza */}
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded transition-all duration-300"
            style={{
              backgroundColor: i <= score ? strengthColor : 'var(--color-cyber-border)',
            }}
          />
        ))}
      </div>
      {/* Label */}
      <p className="text-xs font-mono" style={{ color: strengthColor }}>
        SEGURIDAD: {strengthLabel}
      </p>
      {/* Checklist */}
      <ul className="space-y-1">
        {checks.map((check) => (
          <li
            key={check.label}
            className="text-xs font-mono flex items-center gap-2"
            style={{
              color: check.valid
                ? 'var(--color-matrix-green)'
                : 'var(--color-cyber-text-dim)',
            }}
          >
            {check.valid ? '✓' : '○'} {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ═══════════════════════════════════════
// FORMULARIO INTERNO
// ═══════════════════════════════════════

function RegisterFormInner() {
  const [serverError, setServerError]   = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess]           = useState(false);
  const { executeRecaptcha }            = useGoogleReCaptcha();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const passwordValue = watch('password', '');

  const onSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    setIsSubmitting(true);

    try {
      if (!executeRecaptcha) {
        setServerError('reCAPTCHA no está listo. Intenta de nuevo.');
        return;
      }
      const recaptchaToken = await executeRecaptcha('register');

      await api.post('/auth/register', {
        full_name:       data.fullName,
        email:           data.email,
        password:        data.password,
        recaptcha_token: recaptchaToken,
      });

      setSuccess(true);

    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as {
          response?: { data?: { message?: string }; status?: number };
        };
        const status  = axiosError.response?.status;
        const message = axiosError.response?.data?.message;

        if (status === 409) {
          setServerError('Este email ya está registrado.');
        } else if (status === 429) {
          setServerError('Demasiados intentos. Espera unos minutos.');
        } else {
          setServerError(message ?? 'Error del servidor. Intenta más tarde.');
        }
      } else {
        setServerError('Sin conexión. Verifica tu red.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Pantalla de éxito ──
  if (success) {
    return (
      <div className="cyber-card p-8 w-full text-center space-y-4">
        <div className="text-5xl">{'✓'}</div>
        <h2 className="text-[var(--color-matrix-green)] font-display text-xl font-bold tracking-widest">
          ACCESO SOLICITADO
        </h2>
        <p className="text-[var(--color-cyber-text-dim)] text-sm font-mono">
          Tu cuenta ha sido creada. Ya puedes iniciar sesión.
        </p>
        
        <a href="/login" className="cyber-btn inline-block px-6 py-3 rounded text-sm tracking-widest mt-4">
          IR AL LOGIN
        </a>
      </div>
    );
  }

  return (
    <div className="cyber-card p-8 w-full">

      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="cyber-glitch text-3xl font-bold mb-2" data-text="NUEVO_ACCESO">
          NUEVO_ACCESO
        </h1>
        <p className="text-[var(--color-cyber-text-dim)] text-sm">
          Solicita credenciales para el sistema
        </p>
      </div>

      {/* Error del servidor */}
      {serverError && (
        <div className="mb-6 p-3 border border-[var(--color-cyber-red)] bg-[var(--color-cyber-red-glow)] rounded text-[var(--color-cyber-red)] text-sm font-mono">
          {'⚠'} {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

        {/* Nombre completo */}
        <div className="space-y-2">
          <label className="block text-sm text-[var(--color-matrix-green)] font-mono tracking-widest uppercase">
            {'▸'} Nombre completo
          </label>
          <input
            {...register('fullName')}
            type="text"
            placeholder="John Doe"
            autoComplete="name"
            className={`cyber-input w-full px-4 py-3 rounded text-sm ${errors.fullName ? 'border-[var(--color-cyber-red)]' : ''}`}
          />
          {errors.fullName && (
            <p className="text-[var(--color-cyber-red)] text-xs font-mono">
              {'⚠'} {errors.fullName.message}
            </p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-2">
          <label className="block text-sm text-[var(--color-matrix-green)] font-mono tracking-widest uppercase">
            {'▸'} Email
          </label>
          <input
            {...register('email')}
            type="email"
            placeholder="usuario@dominio.com"
            autoComplete="email"
            className={`cyber-input w-full px-4 py-3 rounded text-sm ${errors.email ? 'border-[var(--color-cyber-red)]' : ''}`}
          />
          {errors.email && (
            <p className="text-[var(--color-cyber-red)] text-xs font-mono">
              {'⚠'} {errors.email.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-2">
          <label className="block text-sm text-[var(--color-matrix-green)] font-mono tracking-widest uppercase">
            {'▸'} Contraseña
          </label>
          <input
            {...register('password')}
            type="password"
            placeholder="••••••••"
            autoComplete="new-password"
            className={`cyber-input w-full px-4 py-3 rounded text-sm ${errors.password ? 'border-[var(--color-cyber-red)]' : ''}`}
          />
          {errors.password && (
            <p className="text-[var(--color-cyber-red)] text-xs font-mono">
              {'⚠'} {errors.password.message}
            </p>
          )}
          <PasswordStrength password={passwordValue} />
        </div>

        {/* Confirmar Password */}
        <div className="space-y-2">
          <label className="block text-sm text-[var(--color-matrix-green)] font-mono tracking-widest uppercase">
            {'▸'} Confirmar contraseña
          </label>
          <input
            {...register('confirmPassword')}
            type="password"
            placeholder="••••••••"
            autoComplete="new-password"
            className={`cyber-input w-full px-4 py-3 rounded text-sm ${errors.confirmPassword ? 'border-[var(--color-cyber-red)]' : ''}`}
          />
          {errors.confirmPassword && (
            <p className="text-[var(--color-cyber-red)] text-xs font-mono">
              {'⚠'} {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={`cyber-btn w-full py-3 rounded text-sm tracking-widest ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {isSubmitting ? '[ PROCESANDO... ]' : '[ SOLICITAR ACCESO ]'}
        </button>

      </form>

      {/* Link al login */}
      <p className="mt-6 text-center text-sm text-[var(--color-cyber-text-dim)]">
        {'¿Ya tienes acceso? '}
        <a href="/login" className="text-[var(--color-cyber-cyan)] hover:text-[var(--color-matrix-green)] transition-colors duration-200 font-mono">
          INICIAR_SESIÓN
        </a>
      </p>

    </div>
  );
}

// ═══════════════════════════════════════
// EXPORT
// ═══════════════════════════════════════

export default function RegisterForm({ recaptchaSiteKey }: RegisterFormProps) {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={recaptchaSiteKey}>
      <RegisterFormInner />
    </GoogleReCaptchaProvider>
  );
}