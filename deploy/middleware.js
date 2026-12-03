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

// Same look as the show's intro screen: dark red neon, grid floor, scanlines.
// Fonts come from /css/fonts.css + /fonts/, which the gate lets through without a login.
export function loginHtml(error, next) {
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Jankenpon Live · Đăng nhập</title>
<link rel="stylesheet" href="/css/fonts.css">
<style>
  :root {
    color-scheme: dark;
    --bg: #080103; --red: #ff1f3d; --red2: #ff4d64; --pink: #ff8a9c; --core: #fff0f2; --gold: #ffc23d;
    --lat: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif;
    --jpr: "M PLUS Rounded 1c", "Noto Sans JP", "Yu Gothic", sans-serif;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; overflow-x: hidden; }
  body {
    min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 32px 16px;
    font-family: var(--lat); color: var(--core); -webkit-font-smoothing: antialiased; overflow-x: hidden;
    background: radial-gradient(ellipse at 50% 40%, #2a0610 0%, #12020a 45%, var(--bg) 80%) fixed, var(--bg);
  }
  /* stage dressing */
  .floor { position: fixed; left: -50%; right: -50%; bottom: 0; height: 38vh; pointer-events: none;
    background:
      linear-gradient(rgba(255,40,70,.28) 2px, transparent 2px) 0 0 / 80px 80px,
      linear-gradient(90deg, rgba(255,40,70,.28) 2px, transparent 2px) 0 0 / 80px 80px;
    transform: perspective(380px) rotateX(62deg); transform-origin: 50% 100%;
    -webkit-mask-image: linear-gradient(transparent, #000 70%); mask-image: linear-gradient(transparent, #000 70%);
    animation: roll 3s linear infinite; }
  .horizon { position: fixed; left: 0; right: 0; bottom: 38vh; height: 2px; pointer-events: none;
    background: linear-gradient(90deg, transparent, rgba(255,40,70,.8) 20%, rgba(255,90,110,1) 50%, rgba(255,40,70,.8) 80%, transparent);
    box-shadow: 0 0 22px 5px rgba(255,30,60,.4); opacity: .6; }
  body::before { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 5;
    background: radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,.8) 100%); }
  body::after { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 6;
    background: repeating-linear-gradient(0deg, rgba(0,0,0,.16) 0 1px, transparent 1px 3px); }

  main { position: relative; z-index: 2; width: 100%; max-width: 440px; text-align: center; }
  .brand { margin: 0 -60px; }
  .tag { font-weight: 600; font-size: 12px; letter-spacing: .5em; padding-left: .5em; color: #f3d0d6; opacity: .8; }
  h1 { margin: 6px 0 0; font: 800 clamp(34px, 11vw, 76px)/1.2 var(--jpr); letter-spacing: .04em; white-space: nowrap;
    color: transparent; -webkit-text-stroke: 2px #ffb3bf;
    filter: drop-shadow(0 0 3px var(--red2)) drop-shadow(0 0 12px var(--red)) drop-shadow(0 0 28px rgba(255,31,61,.7));
    animation: flickerOn 1.4s .2s both; }
  .en { margin-top: 4px; font-weight: 900; font-size: clamp(14px, 4.2vw, 22px); letter-spacing: .5em; padding-left: .5em; white-space: nowrap; color: #ff8fa0; }

  .hands { display: flex; justify-content: center; gap: 14px; margin: 26px 0 22px; }
  .hand { width: 74px; padding: 8px 0; border-radius: 999px; font: 700 15px var(--jpr); letter-spacing: .08em;
    color: rgba(255,179,191,.45); border: 1.5px solid rgba(255,77,100,.3); animation: pick 2.4s infinite; }
  .hand:nth-child(2) { animation-delay: .8s; } .hand:nth-child(3) { animation-delay: 1.6s; }

  form { padding: 26px 24px 22px; border-radius: 18px; text-align: left;
    background: linear-gradient(180deg, rgba(40,6,14,.82), rgba(14,2,7,.88));
    border: 1px solid rgba(255,77,100,.45);
    box-shadow: 0 0 0 1px rgba(255,31,61,.12), 0 0 30px rgba(255,31,61,.22), inset 0 0 40px rgba(255,31,61,.06), 0 30px 80px rgba(0,0,0,.6);
    animation: rise .7s .4s both; }
  form.bad { animation: shake .45s; }
  label { display: block; margin-bottom: 8px; font-weight: 700; font-size: 12px; letter-spacing: .3em; color: var(--pink); }
  .field { position: relative; }
  input[type=password], input[type=text] { width: 100%; height: 54px; padding: 0 54px 0 18px; border-radius: 12px;
    font: 600 18px var(--lat); letter-spacing: .08em; color: var(--core); caret-color: var(--red2);
    background: rgba(0,0,0,.5); border: 1.5px solid rgba(255,77,100,.35); transition: border-color .2s, box-shadow .2s; }
  input::placeholder { color: rgba(255,200,208,.3); letter-spacing: .02em; font-weight: 400; }
  input:focus { outline: none; border-color: var(--red2); box-shadow: 0 0 0 3px rgba(255,31,61,.2), 0 0 22px rgba(255,31,61,.35); }
  form.bad input { border-color: var(--red); }
  .eye { position: absolute; right: 6px; top: 6px; width: 42px; height: 42px; border: 0; border-radius: 9px; cursor: pointer;
    background: transparent; color: rgba(255,179,191,.6); display: grid; place-items: center; }
  .eye:hover, .eye:focus-visible { color: var(--core); background: rgba(255,77,100,.14); outline: none; }
  .eye svg { width: 22px; height: 22px; }
  .eye .off { display: none; } .eye[aria-pressed=true] .on { display: none; } .eye[aria-pressed=true] .off { display: block; }
  .go { margin-top: 16px; width: 100%; height: 54px; border: 0; border-radius: 12px; cursor: pointer;
    font: 800 16px var(--lat); letter-spacing: .25em; padding-left: .25em; color: #fff;
    background: linear-gradient(180deg, #ff4d64, #d80f2e);
    box-shadow: 0 0 0 1px rgba(255,160,175,.4) inset, 0 6px 0 #7a0618, 0 0 28px rgba(255,31,61,.45);
    transition: transform .08s, box-shadow .08s, filter .2s; }
  .go:hover { filter: brightness(1.1); }
  .go:active { transform: translateY(4px); box-shadow: 0 0 0 1px rgba(255,160,175,.4) inset, 0 2px 0 #7a0618, 0 0 20px rgba(255,31,61,.4); }
  .go:focus-visible { outline: 3px solid var(--gold); outline-offset: 3px; }
  .err { display: flex; gap: 8px; align-items: center; margin: 14px 0 0; padding: 10px 12px; border-radius: 10px;
    font-size: 14px; color: #ffd0d7; background: rgba(255,31,61,.14); border: 1px solid rgba(255,31,61,.4); }
  .press { margin-top: 22px; font-weight: 700; font-size: 12px; letter-spacing: .4em; padding-left: .4em; color: var(--gold);
    text-shadow: 0 0 10px rgba(255,194,61,.6); animation: blink 1.2s steps(1) infinite; }

  @keyframes flickerOn { 0% { opacity: 0; } 10% { opacity: 1; } 14% { opacity: .2; } 22% { opacity: 1; } 30% { opacity: .4; } 40%, 100% { opacity: 1; } }
  @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
  @keyframes pick { 0%, 28%, 100% { color: rgba(255,179,191,.45); border-color: rgba(255,77,100,.3); box-shadow: none; }
    6%, 22% { color: #fff; border-color: var(--red2); box-shadow: 0 0 16px rgba(255,31,61,.55), inset 0 0 10px rgba(255,31,61,.3); text-shadow: 0 0 8px var(--red2); } }
  @keyframes shake { 0%, 100% { transform: none; } 20% { transform: translateX(-10px); } 40% { transform: translateX(9px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
  @keyframes blink { 50% { opacity: 0; } }
  @keyframes roll { to { background-position: 0 80px, 0 0; } }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
</style></head><body>
<div class="floor"></div><div class="horizon"></div>
<main>
  <div class="brand">
    <div class="tag">STAGE ACCESS</div>
    <h1>じゃんけんぽん</h1>
    <div class="en">JANKENPON LIVE</div>
  </div>
  <div class="hands" aria-hidden="true"><span class="hand">グー</span><span class="hand">チョキ</span><span class="hand">パー</span></div>
  <form method="post" action="/login"${error ? ' class="bad"' : ''}>
    <label for="pw">MẬT KHẨU</label>
    <div class="field">
      <input type="password" id="pw" name="password" placeholder="Nhập mật khẩu" autocomplete="current-password" autofocus required${error ? ' aria-invalid="true" aria-describedby="err"' : ''}>
      <button type="button" class="eye" aria-label="Hiện mật khẩu" aria-pressed="false">
        <svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
        <svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
      </button>
    </div>
    <input type="hidden" name="next" value="${esc(next)}">
    <button type="submit" class="go">VÀO SÂN KHẤU ▶</button>
    ${error ? '<p class="err" id="err" role="alert">✋ Sai mật khẩu rồi, thử lại nhé.</p>' : ''}
  </form>
  <div class="press" aria-hidden="true">PRESS ENTER</div>
</main>
<script>
  const eye = document.querySelector('.eye'), pw = document.getElementById('pw');
  eye.addEventListener('click', () => {
    const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', show);
    eye.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    pw.focus();
  });
  document.querySelector('form').addEventListener('submit', e => { e.submitter && (e.submitter.textContent = 'ĐANG VÀO…'); });
</script>
</body></html>`;
}

function loginPage(error, next) {
  return new Response(loginHtml(error, next), {
    status: error ? 401 : 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

// Only allow same-site relative redirects after login.
function safeNext(value) {
  // Browsers read a backslash as "/", so "/\evil.com" would leave the site just like "//evil.com".
  return typeof value === 'string' && /^\/(?![\/\\])/.test(value) && !value.includes('\\') ? value : '/';
}

export default async function middleware(request) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return new Response('Site is locked: SITE_PASSWORD is not set.', { status: 503 });

  const url = new URL(request.url);
  // The login page needs the app's fonts; they hold nothing private.
  if (url.pathname === '/css/fonts.css' || url.pathname.startsWith('/fonts/')) return;

  const expected = await tokenFor(password);

  if (url.pathname === '/logout') {
    return new Response(null, {
      status: 303,
      headers: { location: '/login', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
    });
  }

  if (url.pathname === '/login') {
    if (request.method === 'POST') {
      let form;
      try { form = await request.formData(); } catch { return loginPage(true, '/'); } // not a form post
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
