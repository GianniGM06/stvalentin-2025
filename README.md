# Les Enigmes du 14 Fevrier

Application web de jeux/enigmes pour la Saint-Valentin 2025.

## Installation locale

1. Cloner le repo
   ```bash
   git clone https://github.com/[username]/stvalentin-2025.git
   cd stvalentin-2025
   ```

2. Ouvrir `index.html` dans un navigateur
   - Aucune dependance a installer
   - Fonctionne en local sans serveur

## Deploiement sur GitHub Pages

1. Pusher les fichiers (sauf solutions.md)
   ```bash
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

2. Activer GitHub Pages :
   - Settings > Pages
   - Source : branch `main`, dossier `/ (root)`
   - Sauvegarder

3. L'URL sera : `https://[username].github.io/stvalentin-2025`

## Structure du projet

- `index.html` : Page d'accueil
- `level1-5.html` : Pages des 5 niveaux
- `/css` : Styles
- `/js` : Logique des jeux
- `/data` : Donnees statiques (activites, mots croises)
- `solutions.md` : Solutions (gitignored, pour tests uniquement)

## Reinitialiser la progression

- Via l'interface : lien "Reinitialiser" en bas de la page d'accueil
- Via Console : `localStorage.removeItem('stvalentin2025_progress')`

## Technologies

- HTML5, CSS3, JavaScript vanilla
- Local Storage pour la sauvegarde
- Compatible Chrome, Safari, Firefox, Edge

## Auteur

Fait avec amour par Gianni - Fevrier 2025
