# 🍻 La Tournée

Jeu de soirée gratuit, à jouer sur un seul téléphone qui tourne dans le groupe.

- **4 modes** : 🟢 Soft · 🟠 Chaud · 🔴 Hardcore · 💧 Sans alcool
- **9 types de cartes** : Défi, Tous ceux qui…, Le groupe désigne, Duel, Règle, Catégorie, Distribution, Rôle, Vérité
- Les règles et les rôles s'arrêtent tout seuls après quelques tours.
- Pas de répétition de carte dans une partie, joueurs tirés de façon équilibrée.
- Fonctionne hors ligne et s'installe sur l'écran d'accueil (PWA).

## Lancer en local

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Ajouter / modifier des cartes

Tout est dans `cards.js`. `{A}` et `{B}` sont remplacés par des prénoms de joueurs.
Après une modification, change `VERSION` dans `sw.js` pour que les téléphones récupèrent la nouvelle version.

## Mettre en ligne (GitHub Pages)

Settings → Pages → Source : « Deploy from a branch » → choisir la branche et `/ (root)`.
