import { defineMiddleware } from 'astro:middleware';

const PUBLIC_ROUTES = ['/login', '/register'];


export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  // Lee la cookie del refresh_token que setea Flask
  const refreshToken = context.cookies.get('refresh_token_cookie')?.value;

  // ── Usuario NO autenticado intenta acceder a ruta protegida ──
  if (!isPublicRoute && !refreshToken) {
    return context.redirect('/login');
  }

  // ── Usuario autenticado intenta ir al login o registro ──
  if (isPublicRoute && refreshToken) {
    return context.redirect('/dashboard');
  }

  return next();
});