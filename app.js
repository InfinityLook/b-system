let deferredPrompt;
let serviceWorkerRegistration;
let isReloading = false;
const installBtn = document.getElementById('installBtn');

if ('serviceWorker' in navigator) {
  const alreadyControlled = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Reload once when an already-running app receives an updated service worker.
    if (alreadyControlled && !isReloading) {
      isReloading = true;
      window.location.reload();
    }
  });

  navigator.serviceWorker.register('./sw.js')
    .then((registration) => {
      serviceWorkerRegistration = registration;
      console.log('B-System SW aktivní');
      registration.update().catch((err) => console.warn('Kontrola aktualizace SW selhala:', err));
    })
    .catch((err) => console.error('Chyba SW:', err));

  // Check for changed app files while the app is open. This also catches changes
  // to HTML/CSS/JS when the service worker file itself has not changed.
  startUpdateWatcher();
}

function startUpdateWatcher() {
  const filesToCheck = ['./index.html', './app.js', './style.css', './manifest.json'];
  let originalVersions;
  let checkInProgress = false;

  async function getVersions() {
    const entries = await Promise.all(filesToCheck.map(async (file) => {
      const response = await fetch(file, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Nelze načíst ${file}: ${response.status}`);
      return [file, await response.text()];
    }));
    return new Map(entries);
  }

  async function checkForChanges() {
    if (checkInProgress || isReloading) return;
    checkInProgress = true;

    try {
      const versions = await getVersions();
      if (!originalVersions) {
        originalVersions = versions;
      } else if (filesToCheck.some((file) => originalVersions.get(file) !== versions.get(file))) {
        isReloading = true;
        window.location.reload();
      }
    } catch (err) {
      // A temporary offline/network error should not interrupt the app.
      console.warn('Kontrola aktualizace aplikace selhala:', err);
    } finally {
      checkInProgress = false;
    }
  }

  checkForChanges();
  window.setInterval(checkForChanges, 30_000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForChanges();
      serviceWorkerRegistration?.update().catch(() => {});
    }
  });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  if (installBtn) installBtn.hidden = false;
});

installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});
