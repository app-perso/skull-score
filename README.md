# Skull

Carnet de score en français pour les soirées cartes entre pirates : paris, plis, bonus, classement et statistiques.

- S'installe sur l'écran d'accueil et marche hors ligne.
- Les données restent sur le téléphone : ni compte, ni publicité, ni mesure d'audience.
- Export et import d'une copie depuis l'accueil.

## Développement

```sh
npm install
npm run dev     # serveur local
npm test        # règles de score, trophées, stats, sauvegarde
npm run build   # appli prête à publier dans dist/
```

- `src/core` : règles et calculs, sans affichage, testés. Seules les saisies sont enregistrées, les points sont recalculés.
- `src/store.ts` et `src/db.ts` : actions, annulation et sauvegarde (IndexedDB).
- `src/ui` : écrans.

## Mise en ligne

Chaque envoi sur `main` lance les tests puis publie sur GitHub Pages. À faire une fois : **Settings → Pages → Source : GitHub Actions**.

Polices : Pirata One et Cabin (licence OFL).
