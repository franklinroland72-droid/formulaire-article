// Connecteur du Power-Up : ajoute le bouton « Ajouter un article » au tableau.
import { CONFIG } from './config.js';

const ICONE = new URL('./icon.svg', window.location.href).href;

window.TrelloPowerUp.initialize(
  {
    'board-buttons': () => [
      {
        icon: { dark: ICONE, light: ICONE },
        text: 'Ajouter un article',
        // Seuls les membres qui peuvent modifier le tableau voient le bouton.
        condition: 'edit',
        callback: (t) =>
          t.modal({
            title: 'Ajouter un article',
            url: './form.html',
            height: 640,
            fullscreen: false,
          }),
      },
    ],
  },
  { appKey: CONFIG.cleApi, appName: CONFIG.nomApplication },
);
