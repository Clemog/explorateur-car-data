# Explorateur poids & consommation

Petit explorateur statique : on choisit une **marque** (champ de recherche), un **modèle**, puis
une **motorisation/génération**, et la page affiche le **poids** et la **consommation mixte**
moyens.

Données : [cardata.wiki](https://cardata.wiki), licence **CC BY 4.0** — **149 marques**
(157 sur le site, 8 sans aucune donnée chiffrée), 4 849 modèles, 10 651 lignes poids/conso
agrégées, dont Tesla et les marques américaines/asiatiques.

## Lancer

```bash
./serve.sh          # http://localhost:8000
./serve.sh 8123     # autre port
```

Un serveur est nécessaire (le chargement du JSON passe par `fetch()`, bloqué en `file://`).

## Contenu

| Fichier | Rôle |
|---|---|
| `public/index.html`, `styles.css`, `app.js` | l'interface (HTML/CSS/JS sans dépendance) |
| `public/vehicules.json` | données imbriquées marques → modèles → carburants → générations (2,5 Mo) |
| `build_data.py` | régénère `public/vehicules.json` depuis `data/source/vehicules_agreges.csv` |
| `data/source/` | CSV produits par le scraper (`vehicules_agreges.csv`, `variantes_brutes.csv`) |
| `test/explorer.test.js` | test fonctionnel du parcours complet sous jsdom (`npm test`) |

## Chaîne de données

```
cardata.wiki  →  scrape.py (hors projet, ~/cardata-scrape)
              →  vehicules_agreges.csv
              →  build_data.py  →  public/vehicules.json  →  explorateur
```

Pour mettre à jour les données : remplacer `data/source/vehicules_agreges.csv`, puis
`npm run build`.

## Ce que la page affiche

- Poids moyen (kg) avec min–max et nombre de variantes qui ont contribué ;
- Consommation **mixte** moyenne (L/100 km) avec min–max et nombre de variantes ;
- Pour **toutes les électriques** (pas seulement Tesla) : **autonomie** moyenne (min–max),
  capacité de **batterie** et consommation électrique estimée (kWh/100 km = 100 × batterie /
  autonomie). Couverture sur 436 lignes électriques : 325 avec autonomie, 308 avec batterie
  (la capacité est lue dans `batteryKwh`, sinon extraite du nom de variante — « e Vitara 61kWh » —
  et alors signalée « capacité annoncée »). 36 lignes restent sans aucune des deux, la source
  étant muette ;
- CO₂ moyen, période de la génération, nombre de variantes ;
- Un tableau « toutes les motorisations » du modèle, cliquable pour changer de génération.

Champs sources : `weightKg`, `fuelEconomyCombinedL100` (repli `fuelEconomyCombinedMpg` →
`282.5 / mpg`), et pour l'électrique `electricRangeKm` / `batteryKwh`. Les valeurs manquantes
s'affichent « — » et ne sont jamais comptées comme zéro.

## Tests

```bash
npm install   # jsdom (dev)
npm test
```

Le test vérifie la recherche de marque (« citro » → CITROEN), la liste des modèles, la présence
de la génération `Diesel · 2018–` du Berlingo, l'affichage de **1 443 kg / 4,2 L/100**, la
recherche de **TESLA** avec la génération `Électrique · 2018–` du Model 3 (**1 725 kg,
579 km, batterie 60,6 kWh**), le clic dans le tableau comparatif et le bouton de
réinitialisation.

## Héberger le prototype

Le prototype est 100 % statique (aucun serveur, aucune base) : n'importe quel hébergement de
fichiers convient.

| Besoin | Solution | Commande |
|---|---|---|
| En ligne, gratuit, HTTPS | **GitHub Pages** via le workflow du dépôt | `git push` |
| Partage ponctuel, un seul fichier | `dist/explorateur.html` (données inlinées, double-clic) | `npm run build:single` |
| Local / démo sur la machine | serveur Python | `./serve.sh` |

### GitHub Pages

- Dépôt : `https://github.com/Clemog/explorateur-car-data` (public)
- Site : `https://clemog.github.io/explorateur-car-data/`
- Source publiée : le dossier `public/`, via [.github/workflows/pages.yml](.github/workflows/pages.yml)
  à chaque push sur `main` (**Settings → Pages → Source : GitHub Actions**)
- Le JSON (2,6 Mo) reste loin des limites de Pages (1 Go par site, 100 Mo par fichier).

Autres options sans compte : **Netlify Drop** (glisser `public/`), **Cloudflare Pages**
(`npx wrangler pages deploy public`), ou un tunnel temporaire
(`npx cloudflared tunnel --url http://localhost:8123`).
