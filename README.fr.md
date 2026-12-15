<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  <b>Le firmware de H. J. Berndt sur votre ATS Mini, en trois clics, depuis votre navigateur.</b><br/>
  Rien à installer, aucune ligne de commande, rien à télécharger.
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><img src="docs/assets/readme/flash-button-fr.svg" width="500" alt="⚡ Flasher mon ATS Mini : ouvrir le flasheur web" /></a>
</p>

<p align="center">
  🖥️ Chrome, Edge ou Opera sur ordinateur, 📱 ou Chrome sous Android &nbsp;·&nbsp; 🔌 un câble USB-C <b>de données</b> &nbsp;·&nbsp; 📻 n'importe quel ATS Mini
</p>

<p align="center"><sub>✈️ <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#offline">Fonctionne sans internet</a> : appli installée, kit en un fichier ou <img src="docs/assets/readme/android-app.svg" height="14" alt="" /> <a href="https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest">appli Android 100 % hors ligne</a> &nbsp;·&nbsp; 🔔 <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#notifications">Être prévenu des nouvelles versions</a></sub></p>

<p align="center"><sub><a href="README.md">🇺🇸 Read in English</a></sub></p>

<br/>

## 1 · Choisissez votre firmware

**Sans Bluetooth** est recommandé et déjà sélectionné. Un doute ? [Lequel choisir ?](https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#variants)
Avec Bluetooth, le flasheur crée aussi pour vous les deux fichiers dont cette version a besoin (`ble` et `noserial`) sur le disque de la radio.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-1-fr-dark.svg" />
    <img src="docs/assets/readme/step-1-fr-light.svg" width="760" alt="Étape 1 : les points forts du flasheur défilent ; un interrupteur entre Sans Bluetooth (recommandée) et Avec Bluetooth (expérimentale) montre seulement ce qui change, puis Continuer." />
  </picture>
</p>

## 2 · Il est récupéré et vérifié pour vous

Rien à télécharger : le flasheur récupère le fichier de l'auteur et le vérifie avant que quoi que ce soit puisse être écrit.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-2-fr-dark.svg" />
    <img src="docs/assets/readme/step-2-fr-light.svg" width="760" alt="Étape 2 : le firmware se télécharge, puis quatre vérifications passent au vert : archive, image ESP32-S3, SHA-256, adresse 0x0. Fichier vérifié." />
  </picture>
</p>

## 3 · Branchez, allumez, installez

Branchez la radio, allumez-la, cliquez sur **Connecter**, puis **Installer**. Deux minutes plus tard : des confettis.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-3-fr-dark.svg" />
    <img src="docs/assets/readme/step-3-fr-light.svg" width="760" alt="Étape 3 : le câble USB est branché, la radio s'allume, le firmware est écrit puis vérifié par MD5. C'est fait !" />
  </picture>
</p>

> [!IMPORTANT]
> L'installation réinitialise les réglages et les mémoires de la radio. [Sauvegardez d'abord](https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#backup) si vous y tenez : la sauvegarde et la restauration sont intégrées au flasheur.

<br/>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/docs-button-fr-dark.svg" />
      <img src="docs/assets/readme/docs-button-fr-light.svg" width="380" alt="Une question ? La documentation : sauvegarde, dépannage, FAQ" />
    </picture></a>
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/guestbook/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/guestbook-button-fr-dark.svg" />
      <img src="docs/assets/readme/guestbook-button-fr-light.svg" width="380" alt="Dites merci à Berndt : un petit mot dans le livre d'or" />
    </picture></a>
</p>

<br/>

<p align="center"><sub>Firmware de <a href="http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html"><b>H. J. Berndt</b></a>, tous droits réservés, servi sans modification avec son autorisation et jamais stocké dans ce dépôt.</sub></p>
<p align="center"><sub>Code du flasheur sous <a href="LICENSE">licence MIT</a>, qui ne couvre pas le firmware. Outil non officiel, sans lien avec H. J. Berndt, AMNVOLT, Espressif ou Skyworks.</sub></p>
<p align="center"><sub>Développeurs : <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/fr/#developers">le construire vous-même</a>.</sub></p>

<p align="center"><b>Fait avec passion par Sam &amp; Pierrot.</b></p>
