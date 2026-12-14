# ATS Mini Berndt Web Flasher — Documentation

Tout ce qu'il faut pour installer le **firmware alternatif de H. J. Berndt** sur un récepteur **ATS Mini** (ESP32-S3 + SI4732/SI4735) depuis votre navigateur : ce que fait le flasheur, ce qu'il vérifie, ce qu'il efface, comment sauvegarder et restaurer votre radio, et que faire quand quelque chose ne va pas.

> [!NOTE]
> Ce flasheur est un outil **non officiel** réalisé par Sam & Pierrot. Le firmware est l'œuvre de **H. J. Berndt** et **n'est pas distribué** par ce projet : vous le téléchargez sur [le site de l'auteur](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html) et le flasheur installe seulement le fichier que vous lui donnez.

## Je veux… {#i-want-to}

::: tiles
- zap | [Installer le firmware](#install) | Les quatre étapes du flasheur, une par une.
- hard-drive | [Sauvegarder ma radio d'abord](#backup) | Une copie complète de la flash, depuis le navigateur ou avec esptool.
- undo | [Revenir à mon ancien firmware](#restore) | Restaurer une sauvegarde faite sur cette radio.
- radio | [Savoir quelle version choisir](#variants) | Avec ou sans Bluetooth, et pourquoi pas de BLE sur V4.
- terminal | [Régler les droits du port série sous Linux](#linux-permissions) | uucp, dialout, et ce qu'il ne faut pas faire.
- usb | [Flasher depuis un téléphone Android](#android) | Sans ordinateur, avec deux applications.
- life-buoy | [Résoudre un problème](#troubleshooting) | Chaque message d'erreur, sa signification et la solution.
- shield | [Savoir ce que deviennent mes données](#privacy) | Rien n'est envoyé. Jamais.
- list | [Voir les versions connues](#releases) | Dates, statuts et SHA-256 de chaque version.
:::

## Démarrage rapide {#quick-start}

1. Ouvrez le flasheur dans **Chrome, Edge, Chromium ou Opera sur ordinateur**.
2. Choisissez **votre radio** (V1, V3, V4 ou Autre).
3. Choisissez la **variante du firmware**. Sur un ATS Mini V4, seule la version **sans Bluetooth** est proposée.
4. **Téléchargez** le ZIP sur le site de Berndt et **déposez-le** dans le flasheur. Il est vérifié localement.
5. Branchez la radio avec un câble de **données**, **allumez-la**, cliquez sur **Connecter** et choisissez son port.
6. Cliquez sur **Installer**, cochez la confirmation, puis **Installer maintenant**.
7. Quand **C'est fait !** s'affiche, éteignez puis rallumez la radio.

> [!IMPORTANT]
> Chaque installation **réinitialise les réglages et les mémoires** de la radio (voir [Ce qui est effacé](#what-is-erased)). Si vous y tenez, [sauvegardez](#backup) ou exportez-les d'abord.

## Avant de commencer {#before-you-start}

> [!CAUTION]
> L'auteur présente son firmware comme une version personnelle, en évolution, et sa page comme un journal de développement qui peut contenir des erreurs. L'installer se fait **à vos risques**, exactement comme avec ses propres instructions. Ce flasheur ajoute des vérifications de sécurité, mais il ne peut pas rendre le firmware lui-même exempt de bugs.

### Ce qu'il vous faut {#what-you-need}

| | |
|---|---|
| Radio | Un ATS Mini (ESP32-S3 + SI4732/SI4735) avec **au moins 4 Mo de flash** |
| Câble | Un câble USB-C qui transporte les **données** (beaucoup de câbles bon marché ne font que charger) |
| Ordinateur | Windows, macOS, Linux ou ChromeOS avec un navigateur de bureau |
| Navigateur | Chrome, Edge, Chromium ou Opera, version 89 ou plus récente ([détails](#browsers)) |
| Firmware | L'archive ZIP de la [section de téléchargement de Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html#download) |
| Temps | Environ 2 minutes pour une installation, 2 à 5 minutes pour une sauvegarde complète |

### Identifier votre radio {#identify-your-radio}

La connexion USB **ne permet pas de savoir** quelle révision d'ATS Mini vous avez : le flasheur vous le demande. Votre choix détermine les variantes proposées.

- **ATS Mini V4** : « ATS MINI V4 » est généralement imprimé sur la façade. Choisissez **V4**.
- **ATS Mini V3 / V3S** : la boîte ou l'annonce indique V3. Choisissez **V3**.
- **ATS Mini V1** : le modèle d'origine, en matériel libre. Choisissez **V1**.
- **Pas sûr ?** Choisissez **Autre**. Seule la version sans Bluetooth vous sera proposée, c'est le choix sûr par défaut.

> [!TIP]
> Choisir « Autre » ne vous empêche jamais d'installer la version recommandée. Cela masque seulement la version Bluetooth expérimentale.

### Sauvegarder d'abord {#backup-first}

Une sauvegarde est le seul moyen de retrouver **exactement** ce qu'il y a aujourd'hui sur votre radio : firmware, réglages et fichiers de son disque USB. Cela prend quelques minutes. Voir [Sauvegarde et restauration](#backup).

L'auteur recommande expressément de sauvegarder le firmware d'origine de la radio, car certains appareils récents ont des soucis avec leur écran : avec une sauvegarde, on peut toujours revenir à l'état d'origine. (Il propose une copie de 2 Mo ; nos procédures lisent **toute** la flash, ce qui est plus sûr.)

## Installation pas à pas {#install}

### Étape 1 : votre radio {#step-radio}

![Étape 1 : choisir sa radio](assets/flasher-1-fr.webp)

Cliquez sur l'image de votre radio. Le flasheur passe tout seul à l'étape suivante. Vous pouvez toujours revenir en arrière avec **Retour** ou en cliquant sur une étape terminée dans la barre de progression.

### Étape 2 : la variante du firmware {#step-variant}

![Étape 2 : choisir la variante](assets/flasher-2-fr.webp)

La version **sans Bluetooth**, recommandée par l'auteur, est **présélectionnée** sur toutes les radios : cliquez sur **Continuer**. Sur V1 et V3 vous pouvez choisir à la place la version Bluetooth expérimentale.

Chaque carte montre la dernière version connue, sa date de compilation, ses fonctions et son niveau de confiance sur **votre** radio :

- **Validé avec ce flasheur** : installé et vérifié sur du vrai matériel par les mainteneurs.
- **Testé par l'auteur** : H. J. Berndt indique qu'il fonctionne sur ce matériel.
- **Non testé** : personne ne l'a encore confirmé.

Une carte grisée avec un cadenas n'est **pas proposée** pour la radio choisie. Les règles complètes sont dans [Variantes et compatibilité](#variants).

### Étape 3 : le fichier du firmware {#step-file}

![Étape 3 : déposer le fichier](assets/flasher-3-fr.webp)

1. Cliquez sur le grand bouton **Télécharger**. Il pointe directement vers le fichier de l'auteur pour la variante choisie (`targetTinySA.zip` sans Bluetooth, sur le site de Berndt ; `targetBLEtest.zip` avec Bluetooth, via le lien Dropbox de l'auteur). Le flasheur n'héberge ni ne relaie le fichier.
2. Déposez le ZIP téléchargé sur le flasheur, ou cliquez sur la zone de dépôt pour le choisir. Vous pouvez aussi déposer le `.bin` contenu dans le ZIP.

Si vous préférez, **ou ouvrir la page de téléchargement de l'auteur** vous amène à la section de téléchargement de la page de Berndt.

> [!TIP]
> Le site de Berndt est en HTTP simple. Chrome et Edge peuvent dire que le téléchargement « n'est pas sécurisé » : ouvrez la liste des téléchargements et choisissez **Conserver**. Le flasheur vérifie de toute façon le SHA-256 du fichier avant toute écriture.

Le fichier est ouvert **dans votre navigateur**, jamais envoyé. Le flasheur lance alors toutes les vérifications décrites dans [Les vérifications expliquées](#file-checks) et affiche un verdict :

- **Fichier vérifié** (vert) : le fichier est intact et son SHA-256 correspond à une version connue. Cliquez sur **Continuer**.
- **Fichier inconnu** (orange) : l'image est valide mais absente du catalogue, par exemple une version plus récente pas encore vérifiée. Vous devez cocher une case explicite « Je comprends le risque » pour continuer. Voir [Fichiers inconnus](#unknown-file).
- **Fichier refusé** (rouge) : le fichier est abîmé, n'est pas une image ESP32-S3 fusionnée, ou ne correspond pas à la variante choisie. L'installation est impossible.

Cliquez sur **N vérifications réussies** pour voir la liste détaillée et le SHA-256 du fichier.

### Étape 4 : connecter et installer {#step-install}

![Étape 4 : brancher, allumer, flasher](assets/flasher-4-fr.webp)

1. **Branchez** la radio avec un câble USB de données.
2. **Allumez la radio.** Une radio éteinte n'apparaît pas comme port série et ne peut pas être détectée. C'est la cause de problème la plus fréquente.
3. Cliquez sur **Connecter** et choisissez le port dans la liste du navigateur. Il s'appelle souvent « USB JTAG/serial debug unit » ou affiche l'identifiant `303a:1001`.

Le flasheur dialogue avec le bootloader de l'ESP32-S3 et affiche la puce, la taille de sa flash et son adresse MAC. Il **refuse** de continuer si la puce n'est pas un ESP32-S3, si la taille de la flash est illisible ou si elle est trop petite pour l'image.

> [!NOTE]
> Quand le flasheur se connecte, l'**écran de la radio s'éteint**. C'est normal : la puce est passée en mode téléchargement. Il revient après l'installation, quand vous éteignez puis rallumez la radio.

4. Cliquez sur **Installer**. Une fenêtre de confirmation résume ce qui va être écrit et où. Cochez **J'ai compris que mes réglages seront réinitialisés**, puis **Installer maintenant**.
5. La barre de progression montre l'écriture, puis la vérification. Ne **débranchez pas** la radio pendant ce temps.
6. Quand **C'est fait !** s'affiche, éteignez puis rallumez la radio.

### Ce qui se passe pendant l'installation {#what-happens}

1. L'image est écrite **uniquement à l'adresse 0x0**. Le flasheur refuse toute autre adresse.
2. La taille, le mode et la fréquence de flash inscrits dans l'en-tête sont **conservés tels quels** (le binaire de l'auteur n'est jamais modifié).
3. Les données sont envoyées compressées, puis la puce calcule le **MD5** de la zone écrite.
4. Le flasheur compare ce MD5 avec celui du fichier. S'ils diffèrent, il signale une erreur et vous demande de recommencer.
5. La radio est redémarrée et le flasheur se déconnecte.

### Après l'installation {#after-install}

- Éteignez et rallumez la radio. Le premier démarrage peut prendre quelques secondes de plus.
- Vos réglages sont revenus aux valeurs par défaut : réglez à nouveau le volume, les bandes et les options, ou réimportez vos mémoires exportées.
- Les fichiers du disque USB de la radio sont normalement toujours là (voir plus bas).
- **Câble de charge simple au quotidien.** Le firmware envoie de lui-même des données série. Un câble USB de **données** branché sur une batterie externe peut fortement ralentir le firmware (décodeurs inutilisables, interface qui saccade). Pour recharger, utilisez un simple câble de charge.
- **USB et parasites en ondes courtes.** Quand un ordinateur est branché en USB, la réception en ondes courtes est souvent perturbée. Un isolateur USB (par exemple un isolateur USB-USB ADUM3160) supprime l'essentiel de ces parasites.
- **Le disque USB de la radio** (encodeur enfoncé à l'allumage) n'est pas une vraie clé USB : sa mémoire flash supporte un nombre limité d'écritures (environ 100 000). **Éjectez-le** toujours sur l'ordinateur après y avoir écrit.
- Si l'écran reste noir, voir [Récupération](#recovery).

## Ce qui est effacé {#what-is-erased}

> [!WARNING]
> L'image de Berndt recouvre la zone **NVS** (0x9000 à 0xDFFF) avec des octets vierges. Chaque installation, même standard, **réinitialise les réglages et les mémoires** de la radio.

| Zone | Contenu | Installation standard | Installation propre |
|---|---|---|---|
| Bootloader, table de partitions, application | le firmware | remplacé | remplacé |
| NVS (0x9000) | réglages, mémoires | **réinitialisé** | **réinitialisé** |
| otadata (0xE000) | quel emplacement d'application démarre | réinitialisé (démarre app0) | réinitialisé |
| app1 (0x150000) | second emplacement inutilisé | laissé tel quel | effacé |
| Disque FAT (0x290000) | fichiers du disque USB de la radio | **normalement conservés** | **supprimés** |

### Exporter mémoires et réglages d'abord {#export-memories}

Le firmware peut exporter ses données avant l'installation (commandes tirées de la documentation de l'auteur) :

- Envoyez `4` sur la console série USB pour afficher les mémoires, ou utilisez Backlight 51 puis un appui long sur « Freeze » pour écrire `memo.txt` sur le disque USB de la radio.
- Backlight 54 écrit les réglages dans `settings.txt`.

Copiez ces fichiers sur votre ordinateur avant d'installer.

### Installation standard ou propre {#standard-vs-clean}

| | Standard (par défaut) | Installation propre |
|---|---|---|
| Effacement préalable | non | **toute la flash** |
| Réglages | réinitialisés | réinitialisés |
| Fichiers du disque USB | normalement conservés | **supprimés** |
| Quand l'utiliser | toujours, en premier | seulement si le firmware se comporte mal après une installation standard |

L'installation propre se trouve dans **Avancé** à l'étape 4. Elle est désactivée par défaut et demande une **seconde confirmation** dans la fenêtre d'installation.

## Les vérifications expliquées {#file-checks}

Avant toute écriture, le flasheur vérifie le fichier dans votre navigateur :

| Vérification | Signification |
|---|---|
| Archive ouverte en toute sécurité | Le ZIP n'est pas trop gros, contient peu d'entrées, aucun chemin dangereux (`../`) et exactement un `.bin` de firmware. |
| Image ESP32-S3 fusionnée | Le fichier commence par un en-tête d'image ESP construit pour l'ESP32-S3 (identifiant 9), et non par une image d'application seule prévue pour 0x10000. |
| Bootloader intact | La somme de contrôle et l'empreinte SHA-256 du bootloader sont valides. |
| Table de partitions intacte | La table en 0x8000 a une entrée MD5 valide et une partition d'application en 0x10000. |
| Application intacte | La somme de contrôle et l'empreinte SHA-256 de l'application sont valides et elle tient dans sa partition. |
| Écrit en 0x0 uniquement | L'image doit être écrite en 0x0. L'écrire en 0x10000 rendrait la radio incapable de démarrer. |
| Correspond au catalogue | Le SHA-256 du binaire est une version connue de la variante choisie. |
| Fichiers du disque USB conservés | L'image se termine avant la partition FAT : une installation standard n'y touche pas. |

### Fichiers inconnus {#unknown-file}

Un fichier qui passe toutes les vérifications de structure mais dont le SHA-256 **n'est pas dans le catalogue** apparaît comme **Fichier inconnu**. Ce peut être une nouvelle version pas encore vérifiée par la surveillance, ou un fichier modifié. Vous pouvez quand même l'installer après avoir coché **Je comprends le risque et je veux utiliser ce fichier non vérifié**, mais personne ne l'a testé.

### Variante qui ne correspond pas {#variant-mismatch}

Si vous avez choisi « Sans Bluetooth » et déposez la version Bluetooth (ou l'inverse), le flasheur signale l'incohérence et bloque l'installation. Revenez à l'étape 2 ou déposez le bon fichier. Sur un ATS Mini V4, la version Bluetooth est bloquée même si vous la déposez.

## Variantes et compatibilité {#variants}

Berndt publie deux versions du même firmware :

| | Sans Bluetooth (recommandée) | Avec Bluetooth (expérimentale) |
|---|---|---|
| Archive / binaire | `targetTinySA.zip` / `targetRemoteNoBLE.bin` | `targetBLEtest.zip` / `targetBLEtest.bin` |
| Décodeurs CW et RTTY | oui, **avec le [fil GPIO 11](#hardware-mods)** | oui, **avec le [fil GPIO 11](#hardware-mods)** |
| Décodeurs SSTV et WeFAX | oui, **avec le mod micro I2S** | non |
| Spectre audio | oui | oui |
| Contrôle à distance par USB série | oui | oui |
| Contrôle à distance par Bluetooth LE | non | oui |
| Intégration TinySA (expérimentale) | oui | oui |
| RAM libre | normale | très faible, peut être instable |
| Consommation | normale | plus élevée quand le BLE est actif |

### Compatibilité par radio {#compatibility}

{{catalog:compat}}

Ce tableau provient du catalogue du flasheur, les mêmes données que celles qu'il utilise. Détecter un ESP32-S3 ne garantit pas la compatibilité avec toutes les révisions matérielles.

### Pourquoi pas de version Bluetooth sur l'ATS Mini V4 {#ble-on-v4}

L'auteur a développé et testé la version Bluetooth **uniquement sur V1 et V3**, et indique n'avoir jamais eu de V4. La version Bluetooth laisse en plus très peu de mémoire libre. Tant qu'elle n'a pas été testée correctement sur un V4, le flasheur ne la **propose pas** pour le V4. La version sans Bluetooth a été installée et vérifiée sur un V4 avec ce flasheur.

### Modifications matérielles utilisées par l'auteur {#hardware-mods}

Le firmware fonctionne sur une radio non modifiée, mais deux fonctions demandent une petite modification matérielle. L'auteur développe et teste avec les deux, sur V1 et V3, compilé avec un ancien cœur Arduino ESP32-S3 ; les réglages sont optimisés pour exactement cette configuration, et un autre chemin audio peut demander d'autres paramètres.

- **Décodeurs CW et RTTY : un fil vers la GPIO 11.** Pour que l'ESP32-S3 entende le son, un simple fil doit relier la **broche 8 du circuit amplificateur audio** à l'**IO11** de l'ESP32-S3. Sans lui, les décodeurs ne reçoivent rien. Avec lui, les tons autour de 1 kHz sont détectés à partir du volume **30**.
- **SSTV, WeFAX et la cascade rapide : le micro I2S** (section suivante).

> [!WARNING]
> Ce sont des modifications à l'intérieur de la radio, à vos risques. L'auteur les documente pour le matériel ouvert V1. Il n'a ni V4 ni schéma officiel du V4, et il indique que le support à long terme des variantes commerciales (AMNVOLT) n'est pas garanti.

### Le mod micro I2S {#i2s-mod}

Le décodage SSTV et WeFAX demande un micro I2S **INMP441** relié aux **GPIO 12, 13 et 14**, plus le 3,3 V et la masse, comme décrit par l'auteur sur un V1. Sans lui, ces décodeurs n'ont pas d'entrée audio. Des fils non blindés peuvent perturber la réception quand un décodeur I2S tourne.

### Après l'installation de la version Bluetooth {#ble-setup}

La version Bluetooth demande quelques étapes en plus, sinon elle semblera ne pas fonctionner :

1. Sur le disque USB de la radio, créez deux fichiers vides (sans extension) nommés **`noserial`** et **`ble`**. L'auteur recommande vivement `noserial`, et a constaté qu'après une installation neuve le Bluetooth ne pouvait être activé qu'une fois **les deux** fichiers présents, faute de mémoire.
2. Avec `ble`, le Bluetooth s'active tout seul **30 secondes** après l'allumage, tant que vous ne touchez pas à l'encodeur.
3. Pour l'activer à la main : **Backlight 43**, puis un **appui long sur Freeze**. Un symbole BLE gris apparaît et devient bleu quand un appareil est connecté.
4. Connectez-vous avec une application de terminal série Bluetooth LE (la radio se comporte comme un périphérique UART Nordic). Les commandes série habituelles fonctionnent en Bluetooth.

> [!WARNING]
> Le Bluetooth LE est fait pour de petites quantités de données et se perturbe facilement avec de si petites antennes. Si vous comptez dessus pour piloter une radio à l'encodeur défaillant, gardez un câble USB sous la main : sinon vous pouvez vous retrouver bloqué.

## Versions du firmware {#releases}

{{catalog:releases}}

Les noms de version sont ceux de l'auteur. Ce projet n'invente jamais de numéro de version : Berndt identifie ses compilations par une date et une description.

### Statuts des versions {#statuses}

1. **Détectée** : un nouveau fichier ou une nouvelle empreinte a été trouvé sur la page de l'auteur.
2. **En attente de validation** : l'archive a passé les vérifications automatiques et attend un test sur du vrai matériel.
3. **Validée** : installée et testée à la main sur du vrai matériel.

Seule une version **validée** peut devenir la version recommandée. Les deux variantes sont suivies séparément.

## Sauvegarde et restauration {#backup}

> [!IMPORTANT]
> Une sauvegarde contient votre firmware, vos réglages et vos fichiers. Gardez-la sur votre ordinateur et sur un second support. **Ne l'envoyez jamais** sur GitHub ni sur aucun serveur.

### Sauvegarde depuis le navigateur {#web-backup}

À l'étape 4, connectez la radio, ouvrez **Avancé** et cliquez sur **Sauvegarder toute la flash**. Le flasheur :

1. lit toute la flash (4, 8 ou 16 Mo selon votre radio),
2. demande à la puce de calculer le MD5 de la même zone et le compare à ce qu'il a reçu,
3. enregistre le fichier dans votre dossier **Téléchargements** sous le nom `ats-mini-backup-<MAC>-<date>.bin` et affiche son SHA-256.

La sauvegarde web reste marquée **expérimentale** : un premier test sur un ATS Mini V4 était identique octet pour octet sur les zones connues du firmware, et la comparaison avec une sauvegarde en ligne de commande est en cours. Gardez une [sauvegarde en ligne de commande](#cli-backup) comme référence.

### Sauvegarde avec esptool (ligne de commande) {#cli-backup}

Ces commandes ne font que **lire** la flash, sauf la [restauration](#restore). Elles utilisent l'outil officiel d'Espressif, **esptool 5.7.0**. Choisissez votre système une fois avec le sélecteur au-dessus d'une commande : tous les blocs de la page suivent.

#### 1. Installer esptool {#install-esptool}

::: os
```powershell windows
py -m pip install --user pipx
py -m pipx ensurepath          # puis fermez et rouvrez le terminal
pipx install esptool==5.7.0
esptool version                # doit afficher 5.7.0
```
```zsh macos
brew install pipx
pipx ensurepath                # puis fermez et rouvrez le terminal
pipx install esptool==5.7.0
esptool version                # doit afficher 5.7.0
```
```fish linux
sudo pacman -S --needed python-pipx   # Arch / CachyOS
pipx ensurepath                       # puis fermez et rouvrez le terminal
pipx install esptool==5.7.0
esptool version                       # doit afficher 5.7.0
```
```bash linux
sudo apt install pipx            # Debian / Ubuntu  (Fedora: sudo dnf install pipx)
pipx ensurepath                  # puis fermez et rouvrez le terminal
pipx install esptool==5.7.0
esptool version                  # doit afficher 5.7.0
```
:::

Sous Windows, installez d'abord Python si `py` est introuvable : `winget install -e --id Python.Python.3.13`, ou l'installateur de python.org. Sous macOS, installez d'abord [Homebrew](https://brew.sh) si `brew` est introuvable.

#### 2. Trouver le port {#find-port}

Branchez la radio, **allumez-la**, puis :

::: os
```powershell windows
Get-PnpDevice -Class Ports -PresentOnly | Select-Object FriendlyName   # cherchez un port COM comme « Périphérique série USB (COM5) »
$env:ATS_PORT = "COM5"                                               # à adapter à votre port
```
```zsh macos
ls /dev/cu.usbmodem*                     # par exemple /dev/cu.usbmodem1101
export ATS_PORT=/dev/cu.usbmodem1101     # à adapter à votre port
```
```fish linux
ls -l /dev/serial/by-id/          # cherchez « Espressif » ou « USB_JTAG_serial_debug_unit »
set -gx ATS_PORT /dev/ttyACM0     # à adapter à votre port
```
```bash linux
ls -l /dev/serial/by-id/          # cherchez « Espressif » ou « USB_JTAG_serial_debug_unit »
export ATS_PORT=/dev/ttyACM0      # à adapter à votre port
```
:::

#### 3. Lire la puce et la vraie taille de flash {#flash-id}

::: os
```powershell windows
esptool --chip esp32s3 --port $env:ATS_PORT flash-id
```
```zsh macos
esptool --chip esp32s3 --port "$ATS_PORT" flash-id
```
```fish linux
esptool --chip esp32s3 --port $ATS_PORT flash-id
```
```bash linux
esptool --chip esp32s3 --port "$ATS_PORT" flash-id
```
:::

Notez `Chip type`, `Features`, `MAC` et surtout **`Detected flash size`** (4MB, 8MB ou 16MB). Les appareils diffèrent : ne supposez rien.

#### 4. Lire toute la flash {#read-flash}

::: os
```powershell windows
$dir = "$HOME\Downloads\ats-mini-backups"
New-Item -ItemType Directory -Force $dir | Out-Null
$env:ATS_BACKUP = "$dir\ats-mini-full-$(Get-Date -Format yyyyMMdd-HHmmss).bin"
esptool --chip esp32s3 --port $env:ATS_PORT read-flash 0 ALL $env:ATS_BACKUP
```
```zsh macos
mkdir -p ~/Downloads/ats-mini-backups
export ATS_BACKUP=~/Downloads/ats-mini-backups/ats-mini-full-$(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port "$ATS_PORT" read-flash 0 ALL "$ATS_BACKUP"
```
```fish linux
mkdir -p ~/Téléchargements/ats-mini-backups
set -gx ATS_BACKUP ~/Téléchargements/ats-mini-backups/ats-mini-full-(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port $ATS_PORT read-flash 0 ALL $ATS_BACKUP
```
```bash linux
mkdir -p ~/Téléchargements/ats-mini-backups
export ATS_BACKUP=~/Téléchargements/ats-mini-backups/ats-mini-full-$(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port "$ATS_PORT" read-flash 0 ALL "$ATS_BACKUP"
```
:::

`ALL` lit toute la taille détectée. Une flash de 16 Mo prend environ 75 secondes en USB. Sous Windows et macOS, le dossier Téléchargements s'appelle `Downloads` en interne, même en français.

#### 5. Vérifier la sauvegarde {#check-backup}

::: os
```powershell windows
(Get-Item $env:ATS_BACKUP).Length                         # 4194304, 8388608 ou 16777216
(Get-FileHash -Algorithm SHA256 $env:ATS_BACKUP).Hash.ToLower() | Tee-Object "$env:ATS_BACKUP.sha256"
esptool --chip esp32s3 --port $env:ATS_PORT verify-flash 0 $env:ATS_BACKUP   # lecture seule, MD5 calculé sur la puce
esptool --chip esp32s3 image-info $env:ATS_BACKUP                         # doit commencer par un bootloader ESP32-S3 valide
```
```zsh macos
stat -f %z "$ATS_BACKUP"                                              # 4194304, 8388608 ou 16777216
shasum -a 256 "$ATS_BACKUP" | tee "$ATS_BACKUP.sha256"
esptool --chip esp32s3 --port "$ATS_PORT" verify-flash 0 "$ATS_BACKUP"   # lecture seule, MD5 calculé sur la puce
esptool --chip esp32s3 image-info "$ATS_BACKUP"                        # doit commencer par un bootloader ESP32-S3 valide
```
```fish linux
stat -c %s $ATS_BACKUP                                               # 4194304, 8388608 ou 16777216
sha256sum $ATS_BACKUP | tee $ATS_BACKUP.sha256
esptool --chip esp32s3 --port $ATS_PORT verify-flash 0 $ATS_BACKUP   # lecture seule, MD5 calculé sur la puce
esptool --chip esp32s3 image-info $ATS_BACKUP                        # doit commencer par un bootloader ESP32-S3 valide
```
```bash linux
stat -c %s "$ATS_BACKUP"                                                 # 4194304, 8388608 ou 16777216
sha256sum "$ATS_BACKUP" | tee "$ATS_BACKUP.sha256"
esptool --chip esp32s3 --port "$ATS_PORT" verify-flash 0 "$ATS_BACKUP"   # lecture seule, MD5 calculé sur la puce
esptool --chip esp32s3 image-info "$ATS_BACKUP"                        # doit commencer par un bootloader ESP32-S3 valide
```
:::

`verify-flash` doit se terminer par `Verification successful`. Copiez ensuite le `.bin` et le `.sha256` sur un second support.

### Restaurer une sauvegarde {#restore}

> [!CAUTION]
> La restauration **réécrit toute la flash**. Ne restaurez que **votre propre** sauvegarde, faite sur **cette** radio.

Ouvrez un terminal où `ATS_PORT` et `ATS_BACKUP` sont définis (étapes 2 et 4), ou redéfinissez-les avec votre port et votre fichier de sauvegarde.

::: os
```powershell windows
$expected = (Get-Content "$env:ATS_BACKUP.sha256").Trim()
$actual = (Get-FileHash -Algorithm SHA256 $env:ATS_BACKUP).Hash.ToLower()
if ($expected -eq $actual) { "OK" } else { "MISMATCH - do not restore" }   # doit afficher « OK »
esptool --chip esp32s3 --port $env:ATS_PORT write-flash --flash-size keep 0 $env:ATS_BACKUP
```
```zsh macos
shasum -a 256 -c "$ATS_BACKUP.sha256"    # doit afficher « OK »
esptool --chip esp32s3 --port "$ATS_PORT" write-flash --flash-size keep 0 "$ATS_BACKUP"
```
```fish linux
sha256sum -c $ATS_BACKUP.sha256    # doit afficher « OK »
esptool --chip esp32s3 --port $ATS_PORT write-flash --flash-size keep 0 $ATS_BACKUP
```
```bash linux
sha256sum -c "$ATS_BACKUP.sha256"    # doit afficher « OK »
esptool --chip esp32s3 --port "$ATS_PORT" write-flash --flash-size keep 0 "$ATS_BACKUP"
```
:::

`write-flash` vérifie automatiquement les données écrites (« Hash of data verified »). Éteignez et rallumez la radio. La restauration ramène aussi les réglages et les fichiers tels qu'ils étaient au moment de la sauvegarde.

## Navigateurs et ordinateurs {#browsers}

Le flasheur utilise **Web Serial**, que seuls certains navigateurs prennent en charge :

| Navigateur | Fonctionne |
|---|---|
| Chrome, Edge, Chromium, Opera (ordinateur, version 89+) | oui |
| Brave et autres navigateurs basés sur Chromium | Web Serial parfois désactivé ; non testé |
| Firefox, Safari | non |
| Navigateurs sur iPhone et iPad | non |
| Android | pas avec ce flasheur ; voir [Flasher depuis un téléphone Android](#android) |

La page doit être servie en **HTTPS** (ou `localhost` pendant le développement).

- **Windows 10/11** : aucun pilote nécessaire ; la radio apparaît comme port COM.
- **macOS** : aucun pilote nécessaire ; le port est `/dev/cu.usbmodem…`.
- **Linux** : aucun pilote nécessaire, mais votre utilisateur doit avoir le droit d'ouvrir le port (ci-dessous).
- **ChromeOS** : fonctionne dans Chrome.

### Droits du port série sous Linux {#linux-permissions}

La radio apparaît comme `/dev/ttyACM0` (USB natif de l'ESP32-S3, identifiant `303a:1001`). Le groupe propriétaire dépend de la distribution :

| Distribution | Groupe |
|---|---|
| Arch Linux, CachyOS, Manjaro, EndeavourOS | `uucp` |
| Debian, Ubuntu, Linux Mint, Fedora, openSUSE | `dialout` |

::: os
```text windows
Rien à faire sous Windows : tout utilisateur peut ouvrir le port COM de la radio.
```
```text macos
Rien à faire sous macOS : le port /dev/cu.usbmodem… est accessible à l'utilisateur connecté.
```
```fish linux
ls -l /dev/ttyACM*               # affiche le groupe propriétaire
sudo usermod -aG uucp $USER      # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout $USER   # Debian, Ubuntu, Mint, Fedora
# déconnectez-vous puis reconnectez-vous, puis vérifiez :
groups | string match -r 'uucp|dialout'
```
```bash linux
ls -l /dev/ttyACM*               # affiche le groupe propriétaire
sudo usermod -aG uucp "$USER"    # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout "$USER" # Debian, Ubuntu, Mint, Fedora
# déconnectez-vous puis reconnectez-vous, puis vérifiez :
groups | grep -E 'uucp|dialout'
```
:::

> [!WARNING]
> N'utilisez **pas** `chmod 666` ni une règle udev avec `MODE="0666"` : tous les utilisateurs et tous les services de la machine pourraient ouvrir le port.

Fermez tout terminal série (Arduino IDE, CoolTerm, `screen`, `minicom`, un autre onglet) avant de vous connecter : un seul programme peut utiliser le port à la fois.

## Dépannage {#troubleshooting}

| Message | Que faire |
|---|---|
| Web Serial n'est pas disponible dans ce navigateur | Utilisez Chrome, Edge, Chromium ou Opera sur ordinateur ([détails](#browsers)). |
| Web Serial nécessite une page sécurisée | Ouvrez le flasheur en `https://`. |
| Chrome dit que le téléchargement n'est pas sécurisé | Le site de l'auteur est en HTTP. Choisissez **Conserver** dans la liste des téléchargements ; le fichier est ensuite vérifié par SHA-256. |
| Aucun port série n'a été sélectionné | Cliquez à nouveau sur Connecter et choisissez le port. Si la liste est vide, voir « La radio n'a pas répondu ». |
| Le port série n'a pas pu être ouvert | Un autre programme utilise le port : fermez les terminaux série, l'Arduino IDE ou un autre onglet. Sous Linux, vérifiez les [droits](#linux-permissions). |
| La radio n'a pas répondu | La radio est-elle **allumée** ? Le câble est-il un câble de **données** ? Essayez un autre port USB. Si cela échoue encore, forcez le mode téléchargement ([Récupération](#recovery)). |
| L'appareil connecté n'est pas un ESP32-S3 | Mauvais port choisi, ou ce n'est pas un ATS Mini. L'installation est bloquée volontairement. |
| La taille de la flash n'a pas pu être détectée | L'installation est bloquée par sécurité. Débranchez, éteignez et rallumez la radio, puis réessayez. |
| La mémoire flash est trop petite | Cette image demande au moins 4 Mo de flash. |
| Les données écrites ne correspondent pas au fichier | Ne débranchez pas la radio. Réinstallez. Si cela persiste, essayez un autre câble ou un autre port. |
| La connexion USB a été perdue | Reconnectez et réinstallez. Si la radio ne démarre pas, voir [Récupération](#recovery). |
| Image d'application seule prévue pour 0x10000 | Vous avez déposé un fichier d'application seule. Utilisez l'image fusionnée du ZIP de Berndt. |
| SHA-256 absent du catalogue | Voir [Fichiers inconnus](#unknown-file). |
| Plusieurs fichiers .bin trouvés | L'archive n'est pas le ZIP d'origine de l'auteur. Déposez directement le `.bin`, ou retéléchargez le ZIP. |

### Le port n'apparaît pas du tout {#no-port}

1. Vérifiez que la radio est **allumée** après avoir branché le câble.
2. Essayez un autre câble : les câbles de charge seule sont très courants.
3. Essayez un autre port USB, directement sur l'ordinateur plutôt que via un hub.
4. Sous Linux, lancez `ls -l /dev/ttyACM*` radio branchée et allumée. Si rien n'apparaît, c'est un problème de câble ou de matériel, pas de droits.

## Récupération {#recovery}

La **ROM de démarrage** de l'ESP32-S3 **ne peut pas être effacée** : une radio qui ne démarre plus après une installation interrompue peut presque toujours être reflashée.

1. Débranchez la radio, rebranchez-la, allumez-la et réinstallez.
2. Si elle n'est pas détectée et que votre carte a des boutons **BOOT** et **RESET** (il faut ouvrir le boîtier), maintenez **BOOT** en appuyant sur **RESET** ou en branchant l'USB. La puce démarre alors en mode téléchargement et le flasheur peut se connecter.
3. Restaurez votre [sauvegarde](#restore), ou réinstallez le firmware.
4. Si le disque USB de la radio se comporte mal après une installation, l'auteur conseille de le formater depuis l'ordinateur. Ses fichiers sont perdus mais le firmware n'est pas touché.
5. **Pas de boutons BOOT/RESET ?** L'ESP32-S3 n'a pas de puce série séparée : si le firmware ne démarre pas, le port peut ne pas répondre. Vous pouvez tenter de forcer un redémarrage ou le mode téléchargement sans ouvrir le boîtier en basculant les lignes **DTR** et **RTS** depuis un programme de terminal série (par exemple Serial USB Terminal sous Android, ou tout terminal sur ordinateur qui permet de commuter DTR/RTS).
6. **Le disque USB n'apparaît plus.** La procédure de réparation de l'auteur utilise une image spéciale, `targetDRIVE.bin`, disponible sur sa page : effacer toute la flash, écrire `targetDRIVE.bin` en 0x0, allumer et laisser tourner plus de 10 secondes, éteindre, puis allumer encodeur enfoncé (le disque apparaît, vide), éteindre et rallumer, puis allumer encore une fois encodeur enfoncé : un fichier `test.txt` doit maintenant être présent. Réinstallez ensuite le firmware. Cette image n'est pas dans notre catalogue : le flasheur l'affichera comme fichier inconnu.
7. **Revenir à une version précédente.** L'auteur propose aussi sur sa page un firmware précédent comme solution de repli, et un firmware historique de mai 2025. Ils ne sont pas non plus dans notre catalogue.

## Flasher depuis un téléphone Android (autre méthode) {#android}

Ce flasheur demande un ordinateur. L'auteur décrit une autre méthode qui fonctionne depuis un téléphone ou une tablette **Android**, avec deux applications et un câble **USB-C OTG**. Elle n'a pas les vérifications de ce flasheur : lisez d'abord [Ce qui est effacé](#what-is-erased).

1. Installez **Serial USB Terminal** (Kai Morich) et **ESP32_Flash** depuis le Play Store.
2. Téléchargez le ZIP et décompressez le `.bin` dans le dossier que Serial USB Terminal a créé dans Téléchargements (un gestionnaire de fichiers comme Total Commander le fait).
3. Dans Serial USB Terminal, avant de vous connecter : Settings, puis réglez **Flow control** sur DTR/DSR ou RTS/CTS.
4. Connectez-vous, puis utilisez les deux boutons de lignes (DTR/RTS) jusqu'à ce que la radio attende en **mode téléchargement**. Vous pouvez aussi ouvrir la radio et utiliser ses boutons BOOT/RESET.
5. Déconnectez-vous, ouvrez **ESP32_Flash**, choisissez **ESP32-S3**, mettez **Bootloader Auto** sur **OFF**, sélectionnez le `.bin` et indiquez **0x0000** comme adresse.
6. Appuyez sur **Flash** et lisez patiemment les messages. Éteignez puis rallumez ensuite la radio.

> [!IMPORTANT]
> N'utilisez que l'adresse **0x0000**, comme pour toute installation de ce firmware. Sur iPhone ou iPad, il n'y a aucun moyen de flasher la radio.

## Confidentialité et sécurité {#privacy}

- **Rien n'est envoyé.** Archives, firmware, sauvegardes et journaux restent dans votre navigateur et sur votre ordinateur.
- La page n'a **ni statistiques, ni cookies, ni scripts tiers, ni polices externes**. Votre langue et votre thème sont stockés uniquement dans votre navigateur.
- Une **Content Security Policy** stricte n'autorise que le code de la page elle-même et interdit son intégration dans un cadre.
- Le flasheur ne télécharge jamais de firmware de lui-même et n'utilise aucun proxy pour joindre le site de l'auteur.
- Chaque écriture est confirmée par vous, faite à une adresse fixe et vérifiée par MD5.

## Fonctionnement {#how-it-works}

Le flasheur est une page web statique écrite en TypeScript. Il utilise [esptool-js](https://github.com/espressif/esptool-js), le portage JavaScript d'esptool par Espressif, pour dialoguer avec le bootloader ROM de l'ESP32-S3 via Web Serial, et [fflate](https://github.com/101arrowz/fflate) pour ouvrir les ZIP dans le navigateur.

### Organisation de l'image {#image-layout}

Les fichiers de Berndt sont des **images fusionnées** : bootloader, table de partitions et application dans un seul fichier, à écrire en **0x0**.

| Adresse | Contenu |
|---|---|
| 0x0000 | bootloader ESP32-S3 (DIO, 80 MHz, en-tête 4 Mo) |
| 0x8000 | table de partitions |
| 0x9000 | nvs (20 Kio) : réglages, **écrasés par l'image** |
| 0xE000 | otadata (8 Kio), **écrasé par l'image** |
| 0x10000 | app0 (1280 Kio) : l'application |
| 0x150000 | app1 (1280 Kio) |
| 0x290000 | ffat (1408 Kio) : le disque USB de la radio |
| 0x3F0000 | coredump (64 Kio) |

L'en-tête de l'image indique 4 Mo. Sur les radios avec 8 ou 16 Mo de flash c'est sans conséquence : le bootloader et les partitions n'utilisent que les 4 premiers Mo, et le flasheur conserve l'en-tête tel que l'auteur l'a construit.

### Surveillance des mises à jour {#monitoring}

Une tâche planifiée vérifiera la page de l'auteur pour détecter les nouvelles versions. Elle ne supprime jamais les données validées si la page est injoignable, ne publie jamais les fichiers de l'auteur et demande une validation humaine en cas de doute. Les nouvelles versions passent par les [statuts](#statuses) ci-dessus.

## FAQ {#faq}

**Est-ce le flasheur officiel ?**
Non. C'est un outil indépendant. Les questions sur le firmware vont à l'auteur ; celles sur le flasheur vont sur [le GitHub du projet](https://github.com/Pierre747/ats-mini-berndt-web-flasher).

**Pourquoi dois-je télécharger le firmware moi-même ?**
L'auteur n'a pas donné l'autorisation de redistribuer ses fichiers, ce projet ne les héberge donc pas. Le bouton Télécharger pointe vers le fichier de l'auteur, et vous le déposez dans le flasheur. Si l'auteur est d'accord un jour, le flasheur est prêt à récupérer lui-même une copie vérifiée.

**Puis-je revenir au firmware d'origine ?**
Oui, avec votre [sauvegarde](#restore). Sans sauvegarde, il vous faut le fichier d'origine fourni par le fabricant.

**Vais-je perdre mes listes de stations ?**
Les réglages et mémoires en NVS sont réinitialisés à chaque installation. Les fichiers du disque USB de la radio sont normalement conservés par une installation standard. [Exportez vos mémoires](#export-memories) par précaution.

**Puis-je quand même mettre la version Bluetooth sur mon V4 ?**
Pas avec ce flasheur. Voir [pourquoi](#ble-on-v4).

**Est-ce que ça marche sur téléphone ?**
Pas ce flasheur : Web Serial est une fonction des navigateurs de bureau. Sous Android, il existe [une autre méthode avec deux applications](#android). Un iPhone ne peut pas flasher la radio.

## Crédits et licences {#credits}

- **Firmware** : H. J. Berndt, tous droits réservés. [Page d'origine](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html).
- **Flasheur** : Sam & Pierrot, licence MIT. La licence MIT ne s'applique pas au firmware.
- **Bibliothèques** : [esptool-js](https://github.com/espressif/esptool-js) (Apache-2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), icônes [Lucide](https://lucide.dev) (ISC), [SparkMD5](https://github.com/satazor/js-spark-md5) (WTFPL ou MIT), [pako](https://github.com/nodeca/pako) (MIT et Zlib), [markdown-it](https://github.com/markdown-it/markdown-it) pour cette page (MIT).
- **Illustrations** : dessins originaux réalisés pour ce projet. Ils sont stylisés et sans lien avec un fabricant.
- Sans lien avec H. J. Berndt, AMNVOLT, Espressif ou Skyworks.

## Glossaire {#glossary}

| Terme | Signification |
|---|---|
| ESP32-S3 | Le microcontrôleur Espressif de l'ATS Mini. |
| SI4732 / SI4735 | La puce réceptrice radio de Skyworks. |
| Flash | La mémoire qui contient le firmware, les réglages et les fichiers. |
| Image fusionnée | Un fichier unique contenant bootloader, table de partitions et application, écrit en 0x0. |
| NVS | Stockage non volatil : là où vivent les réglages et les mémoires. |
| FAT / FFat | La partition que la radio présente comme disque USB. |
| Web Serial | La fonction du navigateur qui permet à une page de dialoguer avec un appareil série après votre accord. |
| MD5 / SHA-256 | Empreintes d'un fichier, utilisées pour vérifier que rien n'a changé. |
| esptool | L'outil officiel d'Espressif pour flasher en ligne de commande. |
| BLE | Bluetooth Low Energy. |
