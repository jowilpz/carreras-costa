export type ScreenName = 'menu' | 'garage' | 'settings' | 'race' | 'pause' | 'results';

/** Muestra una pantalla. El CSS decide qué se ve según `data-screen`. */
export function showScreen(name: ScreenName) {
  document.body.dataset.screen = name;
  // Con teclado, Intro activa directamente el botón principal
  (document.activeElement as HTMLElement | null)?.blur();
  document.querySelector<HTMLElement>(`#${name} .main`)?.focus({ focusVisible: false } as FocusOptions);
}

/** Une cada botón con `data-action` a su función. */
export function onActions(actions: Record<string, () => void>) {
  for (const button of document.querySelectorAll<HTMLElement>('[data-action]')) {
    button.addEventListener('click', () => actions[button.dataset.action!]());
  }
}

let noticeTimer = 0;

/** Aviso breve durante la carrera. */
export function showNotice(text: string) {
  const notice = document.getElementById('notice')!;
  notice.textContent = text;
  notice.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => notice.classList.remove('visible'), 3500);
}
