// Vercel Routing Middleware: a small password gate in front of the whole site,
// including data/guests.js. The password lives in the SITE_PASSWORD env var
// (Vercel project settings), never in the repo. Localhost (python http.server)
// does not run this file, so the local show is unaffected.

export const config = { matcher: '/:path*' };

const COOKIE = 'jkp_auth';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

async function tokenFor(password) {
  const data = new TextEncoder().encode('jankenpon-live:' + password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  const hit = header.split(/;\s*/).find(c => c.startsWith(name + '='));
  return hit ? hit.slice(name.length + 1) : '';
}

function loginPage(error, next) {
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Jankenpon Live · Đăng nhập</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px;
         background: radial-gradient(circle at 50% 30%, #3a1030, #0d0610 70%); color: #fff;
         font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  form { width: 100%; max-width: 340px; padding: 32px 28px; border-radius: 18px;
         background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14);
         box-shadow: 0 20px 60px rgba(0,0,0,.5); }
  h1 { margin: 0 0 4px; font-size: 24px; letter-spacing: .02em; }
  p { margin: 0 0 20px; color: rgba(255,255,255,.65); font-size: 14px; }
  input { width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 10px; font-size: 16px;
          border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.35); color: #fff; }
  input:focus { outline: 2px solid #ff4fa3; outline-offset: 1px; }
  button { margin-top: 14px; width: 100%; padding: 12px; border: 0; border-radius: 10px; cursor: pointer;
           font-size: 16px; font-weight: 700; color: #fff; background: linear-gradient(90deg, #ff4fa3, #ff8a3d); }
  .err { margin: 12px 0 0; color: #ff8a9a; font-size: 14px; }
</style></head><body>
<form method="post" action="/login">
  <h1>✊ ✋ ✌️ Jankenpon Live</h1>
  <p>Nhập mật khẩu để vào sân khấu.</p>
  <input type="password" name="password" placeholder="Mật khẩu" autocomplete="current-password" autofocus required aria-label="Mật khẩu">
  <input type="hidden" name="next" value="${esc(next)}">
  <button type="submit">Vào</button>
  ${error ? '<p class="err" role="alert">Sai mật khẩu, thử lại nhé.</p>' : ''}
</form></body></html>`;
  return new Response(html, {
    status: error ? 401 : 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

// Only allow same-site relative redirects after login.
function safeNext(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export default async function middleware(request) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return new Response('Site is locked: SITE_PASSWORD is not set.', { status: 503 });

  const url = new URL(request.url);
  const expected = await tokenFor(password);

  if (url.pathname === '/logout') {
    return new Response(null, {
      status: 303,
      headers: { location: '/login', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
    });
  }

  if (url.pathname === '/login') {
    if (request.method === 'POST') {
      const form = await request.formData();
      const given = String(form.get('password') || '');
      const next = safeNext(form.get('next'));
      if (safeEqual(await tokenFor(given), expected)) {
        return new Response(null, {
          status: 303,
          headers: {
            location: next,
            'set-cookie': `${COOKIE}=${expected}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
          },
        });
      }
      await new Promise(r => setTimeout(r, 800)); // slow down guessing
      return loginPage(true, next);
    }
    return loginPage(false, safeNext(url.searchParams.get('next')));
  }

  if (safeEqual(readCookie(request, COOKIE), expected)) return; // authenticated: serve the static file

  // Page navigations get the login form; other files (js/data/video) just get 401.
  if (url.pathname === '/' || url.pathname.endsWith('.html')) {
    return Response.redirect(new URL('/login?next=' + encodeURIComponent(url.pathname), url), 303);
  }
  return new Response('Unauthorized', { status: 401, headers: { 'cache-control': 'no-store' } });
}
