/** Primer archivo que se ejecuta: arranca el juego y avisa si algo falla al cargar. */
import('./main').catch((error) => {
  console.error(error);
  const loading = document.getElementById('loading')!;
  loading.classList.add('failed');
  loading.firstElementChild!.textContent = 'No se ha podido cargar el juego. Comprueba la conexión y recarga la página.';
});

// Copia para jugar sin conexión. Solo en la versión publicada, para no estorbar al programar
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // Sin copia guardada se juega igual, pero con conexión
  });
}
