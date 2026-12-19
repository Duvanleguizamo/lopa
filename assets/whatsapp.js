/* Botón flotante de WhatsApp de LOPA.
   Pon aquí el número con indicativo de país, sin + ni espacios. Ej.: 573001234567 */
var LOPA_WHATSAPP = '573155580333';
var LOPA_WHATSAPP_MSG = 'Hola LOPA, quiero información sobre sus joyas.';

(function () {
  function waLink(text) {
    return 'https://wa.me/' + LOPA_WHATSAPP + '?text=' + encodeURIComponent(text || LOPA_WHATSAPP_MSG);
  }
  window.lopaWaLink = waLink;

  var css = document.createElement('style');
  css.textContent =
    '.lopa-wa{position:fixed;right:22px;bottom:22px;z-index:1000;display:flex;align-items:center;gap:10px;text-decoration:none}' +
    '.lopa-wa__btn{position:relative;width:60px;height:60px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(16,30,24,.35);transition:transform .2s ease}' +
    '.lopa-wa__btn::after{content:"";position:absolute;inset:0;border-radius:50%;animation:lopaWaPulse 2.4s ease-out infinite}' +
    '.lopa-wa:hover .lopa-wa__btn{transform:scale(1.07)}' +
    '.lopa-wa__label{background:#101E18;color:#F2EBDF;border:1px solid rgba(238,203,154,.45);padding:9px 14px;border-radius:999px;font:400 14px Jost,system-ui,sans-serif;white-space:nowrap;opacity:0;transform:translateX(8px);transition:all .25s ease;pointer-events:none}' +
    '.lopa-wa:hover .lopa-wa__label,.lopa-wa:focus-visible .lopa-wa__label{opacity:1;transform:none}' +
    '@keyframes lopaWaPulse{0%{box-shadow:0 0 0 0 rgba(37,211,102,.55)}100%{box-shadow:0 0 0 16px rgba(37,211,102,0)}}' +
    '@media (max-width:600px){.lopa-wa{right:16px;bottom:16px}.lopa-wa__btn{width:56px;height:56px}.lopa-wa__label{display:none}}' +
    '@media (prefers-reduced-motion:reduce){.lopa-wa__btn::after{animation:none}}';
  document.head.appendChild(css);

  var a = document.createElement('a');
  a.className = 'lopa-wa';
  a.href = waLink();
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
  a.innerHTML =
    '<span class="lopa-wa__label">Escríbenos por WhatsApp</span>' +
    '<span class="lopa-wa__btn"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">' +
    '<path fill="#FFFFFF" d="M16 3.2A12.7 12.7 0 0 0 5.1 22.4L3.3 28.8l6.6-1.7A12.8 12.8 0 1 0 16 3.2Zm0 23.3c-2 0-3.9-.5-5.6-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.5Z"/>' +
    '<path fill="#FFFFFF" d="M21.9 18.6c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8 0 1.6 1.2 3.2 1.4 3.4.2.2 2.3 3.5 5.6 4.9 2.8 1.1 3.3.9 3.9.8.6-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4Z"/>' +
    '</svg></span>';
  document.body.appendChild(a);

  // other WhatsApp links on the page (marked with data-wa)
  document.querySelectorAll('a[data-wa]').forEach(function (el) {
    el.href = waLink(el.getAttribute('data-wa') || '');
    el.target = '_blank';
    el.rel = 'noopener';
  });
})();
