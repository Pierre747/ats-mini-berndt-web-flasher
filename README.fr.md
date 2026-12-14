<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  <b>Le firmware de H. J. Berndt sur votre ATS Mini, en trois clics, depuis votre navigateur.</b><br/>
  Rien à installer, aucune ligne de commande, rien à télécharger.
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><b>⚡ Ouvrir le flasheur</b></a>
  &nbsp;·&nbsp;
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/"><b>📖 Documentation</b></a>
  &nbsp;·&nbsp;
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/guestbook/?lang=fr"><b>💜 Livre d'or</b></a>
  &nbsp;·&nbsp;
  <a href="README.md">🇺🇸 English</a>
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><img src="docs/assets/flasher-demo-fr.webp" width="720" alt="Le flasheur en action : choix du firmware, récupération et vérification, connexion de la radio, installation, confettis" /></a>
</p>

## Trois étapes

| 1 · Firmware | 2 · Fichier | 3 · Installation |
|:---:|:---:|:---:|
| <img src="docs/assets/flasher-1-fr.webp" width="260" alt="Choisir le firmware" /> | <img src="docs/assets/flasher-2-hosted-fr.webp" width="260" alt="Récupéré et vérifié" /> | <img src="docs/assets/flasher-4-fr.webp" width="260" alt="C'est fait" /> |
| Sans Bluetooth (recommandé) ou avec Bluetooth (expérimental) | Récupéré pour vous et vérifié : taille, SHA-256, structure de l'image | Branchez, allumez, connectez, installez. Vérifié par MD5 |

Il vous faut **Chrome, Edge, Chromium ou Opera sur ordinateur** et un câble USB-C **de données**. Fonctionne sur tous les ATS Mini : inutile de connaître votre modèle.

> [!NOTE]
> La version **Bluetooth** n'a pas d'I2S : ni SSTV, ni WeFAX, ni spectre audio. Elle est testée par l'auteur sur V1 et V3, pas encore sur le V4. La version **sans Bluetooth** demande le mod micro I2S pour le SSTV, le WeFAX et le spectre audio, et un petit fil pour les décodeurs CW/RTTY. [Détails](https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#variants).

## Sûr par conception

- 🔒 Uniquement un **ESP32-S3** avec au moins 4 Mo de flash, uniquement une image fusionnée, uniquement à l'adresse **0x0**.
- 🧾 Chaque fichier comparé à un catalogue vérifié (SHA-256), chaque écriture relue et contrôlée (MD5).
- ✋ Rien n'est écrit sans votre confirmation explicite. Effacement complet seulement sur demande.
- 🏠 Rien de personnel ne quitte votre ordinateur : pas de pistage, pas de cookies, pas de scripts tiers.

> [!IMPORTANT]
> L'installation réinitialise les réglages et les mémoires de la radio. [Sauvegardez d'abord](https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#backup).

## Dire merci à Berndt

Vous utilisez le firmware depuis un moment et vous l'appréciez ? Laissez quelques mots à H. J. Berndt dans le **[livre d'or](https://ats-mini-berndt-web-flasher.netlify.app/guestbook/?lang=fr#write)**. Aucun argent en jeu, juste un merci qu'il pourra lire. Les messages sont relus avant d'apparaître.

## En savoir plus

La [documentation](https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/) couvre tout le reste : quelle version choisir, sauvegarde et restauration (navigateur ou esptool, pour Windows, macOS et Linux), dépannage, récupération, Android, confidentialité.

<details>
<summary><b>Pour les développeurs</b></summary>

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # tests unitaires et d'interface
npm run build      # site statique dans dist/
```

Vite + TypeScript, [esptool-js](https://github.com/espressif/esptool-js) via Web Serial. `firmware/catalog.json` est la source unique des versions et des empreintes. `npm run build` lance aussi `npm run firmware`, qui télécharge les archives de l'auteur dans `public/firmware/` (ignoré par Git) et ne les garde que si leur taille et leur SHA-256 correspondent au catalogue. Sources de la doc : [docs/DOCUMENTATION.fr.md](docs/DOCUMENTATION.fr.md) et [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md). Voir [CONTRIBUTING.md](CONTRIBUTING.md) et [SECURITY.md](SECURITY.md).
</details>

## Crédits

Le firmware est l'œuvre de **[H. J. Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html)**, tous droits réservés. Le site du flasheur sert ses fichiers sans modification, avec son accord. Ils ne sont jamais stockés dans ce dépôt. Le code du flasheur est sous [licence MIT](LICENSE), qui ne couvre pas le firmware. Outil non officiel, sans lien avec H. J. Berndt, AMNVOLT, Espressif ou Skyworks.

<p align="center"><b>Made with passion by Sam &amp; Pierrot.</b></p>
