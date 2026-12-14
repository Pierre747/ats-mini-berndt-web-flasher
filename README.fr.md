<p align="center">
  <img src="docs/assets/logo.svg" width="96" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  Installez le firmware alternatif de <a href="http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html">H. J. Berndt</a> sur un ATS Mini (ESP32-S3 + SI4732/SI4735) directement depuis votre navigateur.<br/>
  <a href="README.md">English version</a> · <a href="docs/DOCUMENTATION.fr.md">Documentation</a>
</p>

> [!NOTE]
> Outil non officiel, en cours de développement. Le firmware appartient à H. J. Berndt Le site du flasheur sert ses fichiers **sans modification, avec son accord** (décembre 2026, révocable) et les vérifie avant toute écriture. Ils ne sont **pas stockés dans ce dépôt** : la construction du site les télécharge depuis les liens de l'auteur et vérifie leur SHA-256.

<p align="center"><img src="docs/assets/hero-fr.webp" width="760" alt="Le flasheur : choisissez votre firmware, il est récupéré et vérifié, installez" /></p>

## Fonctionnement

| 1. Firmware | 2. Fichier | 3. Installation |
|:---:|:---:|:---:|
| Sans Bluetooth (recommandée) ou Avec Bluetooth (expérimentale) | Récupéré pour vous et vérifié (taille, SHA-256, structure de l'image), ou votre propre ZIP | Contrôle ESP32-S3, confirmation explicite, écriture à 0x0, vérification MD5 |

<p align="center"><img src="docs/assets/flasher-2-hosted-fr.webp" width="640" alt="Le fichier est vérifié dans le navigateur avant toute écriture" /></p>

## Variantes

| | Sans Bluetooth | Avec Bluetooth |
|---|---|---|
| Statut | Recommandée | Expérimentale |
| CW · RTTY · spectre audio · USB série · TinySA | ✓ | ✓ |
| SSTV · WeFAX (modification micro I2S) | ✓ | — |
| Contrôle Bluetooth LE | — | ✓ |
| ATS Mini V4 | validée | pas encore testée |

Berndt a testé les deux versions uniquement sur V1 et V3. Voir la [compatibilité](docs/DOCUMENTATION.fr.md).

## La sécurité d'abord

- Uniquement des ESP32-S3, des images fusionnées et l'adresse **0x0**.
- SHA-256 de chaque fichier comparé à un catalogue vérifié.
- Écriture vérifiée par MD5 relu sur la puce.
- Effacement complet seulement sur demande, avec une seconde confirmation.
- L'installation **réinitialise les réglages** de la radio (ils sont dans l'image). [Sauvegardez d'abord](docs/DOCUMENTATION.fr.md).

## Documentation

Le guide complet (installation, sauvegarde et restauration, compatibilité, dépannage, confidentialité) est publié avec le flasheur sur `/documentation/fr/` en français et `/documentation/` en anglais américain, en mode sombre par défaut. Sa source est [docs/DOCUMENTATION.fr.md](docs/DOCUMENTATION.fr.md) et [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md), mise en page par `npm run docs`.

## Développement local

```fish
npm ci
npm run dev        # http://localhost:5173
npm test           # tests unitaires et d'interface
npm run build      # site statique dans dist/
```

`npm run build` lance aussi `npm run firmware`, qui télécharge les archives de l'auteur dans `public/firmware/` (ignoré par Git) et ne les garde que si leur taille et leur SHA-256 correspondent à `firmware/catalog.json`. Sur Netlify, une différence bloque le déploiement ; en local, elle est seulement signalée. Placez les archives téléchargées vous-même dans `firmware-local/` (ignoré par Git) pour lancer les tests optionnels sur les vrais fichiers.

## Crédits

Firmware © H. J. Berndt, tous droits réservés, servi par le site du flasheur avec son accord et jamais redistribué via ce dépôt. Code du flasheur sous [licence MIT](LICENSE), qui ne couvre pas le firmware. Sans lien avec H. J. Berndt, AMNVOLT, Espressif ou Skyworks.

<p align="center"><b>Made with passion by Sam &amp; Pierrot.</b></p>
