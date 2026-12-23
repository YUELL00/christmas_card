// A small message at the bottom of the screen. With an action (撤销), it stays a little longer
// and the button works; tapping it ends the toast.

let el = null, timer = 0;
// top: under the top bar instead, where the bottom is full of buttons.
export function toast(text, { action = null, ms = 0, top = false } = {}) {
  if (!el) { el = document.createElement('div'); el.className = 'gift-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = '';
  const span = document.createElement('span');
  span.textContent = text;
  el.appendChild(span);
  el.classList.toggle('has-action', !!action);
  el.classList.toggle('is-top', top);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = action.label;
    b.addEventListener('click', () => { clearTimeout(timer); el.classList.remove('is-on'); action.onClick(); });
    el.appendChild(b);
  }
  el.classList.add('is-on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('is-on'), ms || (action ? 4200 : 1600));
}
