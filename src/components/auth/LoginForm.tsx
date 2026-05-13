import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import api from '../../lib/api';
import { setToken } from '../../stores/authStore';

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'El email es requerido')
    .email('Formato de email inválido'),
  password: z
    .string()
    .min(1, 'La contraseña es requerida')
    .min(6, 'Mínimo 6 caracteres'),
});

type LoginFormData = z.infer<typeof loginSchema>;

// ═══════════════════════════════════════
// PROPS
// ═══════════════════════════════════════

interface LoginFormProps {
  recaptchaSiteKey: string;
}

// ═══════════════════════════════════════
// FORMULARIO INTERNO
// ═══════════════════════════════════════

function LoginFormInner() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    setIsSubmitting(true);

    try {
      if (!executeRecaptcha) {
        setServerError('reCAPTCHA no está listo. Intenta de nuevo.');
        return;
      }
      const recaptchaToken = await executeRecaptcha('login');

      const response = await api.post('/auth/login', {
        email:           data.email,
        password:        data.password,
        recaptcha_token: recaptchaToken,
      });

      setToken(response.data.access_token);
      window.location.href = '/dashboard';

    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as {
          response?: { data?: { message?: string }; status?: number };
        };
        const status  = axiosError.response?.status;
        const message = axiosError.response?.data?.message;

        if (status === 401) {
          setServerError('Credenciales incorrectas. Verifica tu email y contraseña.');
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

  return (
    <div className="cyber-card p-8 w-full">

      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="cyber-glitch text-3xl font-bold mb-2" data-text="ACCESO_SISTEMA">
          ACCESO_SISTEMA
        </h1>
        <p className="text-[var(--color-cyber-text-dim)] text-sm">
          Introduce tus credenciales para continuar
        </p>
      </div>

      {/* Error del servidor */}
      {serverError && (
        <div className="mb-6 p-3 border border-[var(--color-cyber-red)] bg-[var(--color-cyber-red-glow)] rounded text-[var(--color-cyber-red)] text-sm font-mono">
          {'⚠'} {serverError}
        </div>
      )}

      {/* Formulario */}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">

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
            autoComplete="current-password"
            className={`cyber-input w-full px-4 py-3 rounded text-sm ${errors.password ? 'border-[var(--color-cyber-red)]' : ''}`}
          />
          {errors.password && (
            <p className="text-[var(--color-cyber-red)] text-xs font-mono">
              {'⚠'} {errors.password.message}
            </p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={`cyber-btn w-full py-3 rounded text-sm tracking-widest ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {isSubmitting ? '[ VERIFICANDO... ]' : '[ INICIAR SESIÓN ]'}
        </button>

      </form>

      {/* Link a registro */}
      <p className="mt-6 text-center text-sm text-[var(--color-cyber-text-dim)]">
        {'¿Sin acceso al sistema? '}
        <a href="/register" className="text-[var(--color-cyber-cyan)] hover:text-[var(--color-matrix-green)] transition-colors duration-200 font-mono">
          SOLICITAR_ACCESO
        </a>
      </p>

    </div>
  );
}

// ═══════════════════════════════════════
// EXPORT — envuelve con el Provider
// ═══════════════════════════════════════

export default function LoginForm({ recaptchaSiteKey }: LoginFormProps) {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={recaptchaSiteKey}>
      <LoginFormInner />
    </GoogleReCaptchaProvider>
  );
}