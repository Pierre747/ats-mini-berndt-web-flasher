# ATS Mini Berndt Web Flasher — Documentation

Tout ce qu'il faut pour installer le **firmware alternatif de H. J. Berndt** sur un récepteur **ATS Mini** (ESP32-S3 + SI4732/SI4735) depuis votre navigateur : ce que fait le flasheur, ce qu'il vérifie, ce qu'il efface, comment sauvegarder et restaurer votre radio, et que faire quand quelque chose ne va pas.

::: if hosted
> [!NOTE]
> Ce flasheur est un outil **non officiel** réalisé par Sam & Pierrot. Le firmware est l'œuvre de **H. J. Berndt**. Avec l'accord de l'auteur, le flasheur **récupère pour vous une copie non modifiée** de son fichier et la vérifie (taille et SHA-256) avant toute écriture.
::: endif
::: if user-supplied
> [!NOTE]
> Ce flasheur est un outil **non officiel** réalisé par Sam & Pierrot. Le firmware est l'œuvre de **H. J. Berndt** et **n'est pas distribué** par ce projet : vous le téléchargez sur [le site de l'auteur](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html) et le flasheur installe seulement le fichier que vous lui donnez.
::: endif

## Je veux… {#i-want-to}

::: tiles
- zap | [Installer le firmware](#install) | Les trois étapes du flasheur, une par une.
- hard-drive | [Sauvegarder ma radio d'abord](#backup) | Une copie complète de la flash, depuis le navigateur ou avec esptool.
- undo | [Revenir à mon ancien firmware](#restore) | Restaurer une sauvegarde faite sur cette radio, depuis le navigateur ou avec esptool.
- radio | [Savoir quelle version choisir](#variants) | Avec ou sans Bluetooth, et ce qui est testé sur quelle radio.
- terminal | [Faire fonctionner le port de la radio](#serial-port) | Windows, macOS ou Linux : trouver le port, l'ouvrir, régler l'accès.
- usb | [Flasher depuis un téléphone Android](#android) | Dans Chrome, avec un adaptateur USB-C OTG. Sans application ni ordinateur.
- plane | [Flasher sans internet](#offline) | Le préparer une fois, puis flasher partout, même en mode avion.
- smartphone | [Installer l'appli Android](#android-app) | Marche sans aucun réseau. Sans Google, sans Play Store, firmware inclus.
- life-buoy | [Résoudre un problème](#troubleshooting) | Chaque message d'erreur, sa signification et la solution.
- shield | [Savoir ce que deviennent mes données](#privacy) | Rien de personnel n'est envoyé. Jamais.
- list | [Voir les versions connues](#releases) | Dates, statuts et SHA-256 de chaque version.
- bell | [Être prévenu des nouvelles versions](#notifications) | Par GitHub, un lecteur de flux, ou une petite pastille sur la page.
- code | [Construire le flasheur moi-même](#developers) | Le lancer en local, le tester, contribuer.
:::

## Démarrage rapide {#quick-start}

1. Ouvrez le flasheur dans **Chrome, Edge, Chromium ou Opera sur ordinateur**, ou dans **Chrome sur un téléphone Android** ([détails](#android)).
2. Gardez le **firmware sans Bluetooth** (recommandé, présélectionné) ou basculez l'interrupteur sur la version Bluetooth expérimentale. Vous n'avez **pas** besoin de connaître le modèle de votre ATS Mini.
::: if hosted
3. Le flasheur **récupère le firmware pour vous** et le vérifie. Attendez **Fichier vérifié**, puis **Continuer**.
::: endif
::: if user-supplied
3. **Téléchargez** le ZIP sur le site de Berndt et **déposez-le** dans le flasheur. Il est vérifié localement.
::: endif
4. Branchez la radio avec un câble de **données**, **allumez-la**, cliquez sur **Connecter** et choisissez son port.
5. Cliquez sur **Installer**, cochez la confirmation, puis **Installer maintenant**.
6. Quand **C'est fait !** s'affiche (avec les confettis), éteignez puis rallumez la radio.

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
| Ordinateur ou téléphone | Windows, macOS, Linux ou ChromeOS avec un navigateur de bureau, ou un téléphone ou une tablette Android avec un adaptateur USB-C OTG |
| Navigateur | Chrome, Edge, Chromium ou Opera, version 89 ou plus récente ; sous Android, Chrome ([détails](#browsers)) |
::: if hosted
| Firmware | Rien à télécharger : le flasheur récupère le fichier de l'auteur et le vérifie |
::: endif
::: if user-supplied
| Firmware | L'archive ZIP de la [section de téléchargement de Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html#download) |
::: endif
| Temps | Environ 2 minutes pour une installation, 2 à 5 minutes pour une sauvegarde complète |

### Faut-il connaître le modèle de sa radio ? {#identify-your-radio}

**Non.** Le firmware de l'auteur fonctionne sur tous les ATS Mini, et il n'y a aucune distinction de taille de flash à faire : le même fichier convient à tous. Beaucoup de gens ne savent pas exactement quelle version ils ont achetée, alors le flasheur ne pose pas la question. À la connexion, il lit lui-même la puce et **refuse** tout ce qui n'est pas un ESP32-S3 avec au moins 4 Mo de flash.

Le modèle ne compte que dans deux cas :

- **La version Bluetooth** : l'auteur l'a testée sur **V1 et V3**. Sur un **V4**, le mainteneur indique qu'elle fonctionne (premier test, décembre 2026). Voir [Bluetooth sur l'ATS Mini V4](#ble-on-v4).
- **Les modifications matérielles** pour les décodeurs : l'auteur les décrit pour la conception V1 libre. Voir [Modifications matérielles](#hardware-mods).

Si vous voulez savoir : « ATS MINI V4 » est généralement imprimé sur la façade d'un V4 ; la boîte ou l'annonce d'un V3 indique V3 ; le V1 est le modèle d'origine en matériel libre. Les autres récepteurs compatibles sont dans [Sur quelles radios il fonctionne](#other-radios).

### Sauvegarder d'abord {#backup-first}

Une sauvegarde est le seul moyen de retrouver **exactement** ce qu'il y a aujourd'hui sur votre radio : firmware, réglages et fichiers de son disque USB. Cela prend quelques minutes. Voir [Sauvegarde et restauration](#backup).

L'auteur recommande expressément de sauvegarder le firmware d'origine de la radio, car certains appareils récents ont des soucis avec leur écran : avec une sauvegarde, on peut toujours revenir à l'état d'origine. (Il propose une copie de 2 Mo ; nos procédures lisent **toute** la flash, ce qui est plus sûr.)

## Installation pas à pas {#install}

### Étape 1 : la variante du firmware {#step-variant}

![Étape 1 : choisir la variante](assets/flasher-1-fr.webp)

Sous le titre, un ruban fait défiler doucement ce que le flasheur fait pour vous : toutes les ATS Mini, 3 clics, zéro cookie, hors ligne, Android, vérification SHA-256, sauvegarde et restauration, Bluetooth configuré automatiquement, et les décodeurs, le micro I2S et le lien TinySA de l'auteur. Il s'arrête sous le pointeur de la souris, et reste immobile (sur plusieurs lignes) si votre système demande de réduire les animations. Il disparaît dès que vous passez aux étapes suivantes.

Le flasheur s'ouvre directement sur cette étape : aucune question sur votre radio. Le choix tient en **un interrupteur** : à gauche, la version **sans Bluetooth**, marquée **Recommandée** par l'auteur et **présélectionnée** ; à droite, la version **avec Bluetooth**, marquée **Expérimentale**. Les deux badges restent toujours visibles. Cliquez sur un côté, ou sur l'interrupteur lui-même, puis sur **Continuer**.

Juste sous l'interrupteur, **Le Bluetooth, pour quels usages ?** mène aux [trois usages pour lesquels il est fait](#why-ble). En dessous, le flasheur montre **seulement ce qui change** entre les deux versions : en vert ce que la version choisie apporte, barré ce qu'elle n'a pas, et une ligne pour ce que les deux partagent (CW, RTTY, contrôle USB et TinySA). Avec la version Bluetooth, un lien **À lire avant** mène à [ce qu'il faut faire après l'installation](#ble-setup). Une petite ligne sous **Continuer** donne la dernière version connue, sa date de compilation et les radios sur lesquelles elle a été testée :

- **Sans Bluetooth** : fonctionne sur tous les ATS Mini ; validée sur un V4 avec ce flasheur, testée par l'auteur sur V1 et V3.
- **Avec Bluetooth** : testée par l'auteur sur V1 et V3 ; **fonctionne sur un V4** d'après un premier test du mainteneur, pas encore validée.

Le tableau complet est dans [Compatibilité par radio](#compatibility).

### Étape 2 : le fichier du firmware {#step-file}

::: if hosted
![Étape 2 : le firmware, récupéré et vérifié pour vous](assets/flasher-2-hosted-fr.webp)

Il n'y a **rien à télécharger**. Dès que vous arrivez à cette étape, le flasheur récupère sur ce site le fichier de l'auteur pour la variante choisie (`targetTinySA.zip` sans Bluetooth, `targetBLEtest.zip` avec Bluetooth) et le vérifie :

- sa **taille** et son **SHA-256** doivent correspondre exactement au catalogue, sinon il est refusé ;
- puis le ZIP est ouvert **dans votre navigateur** et toutes les vérifications décrites dans [Les vérifications expliquées](#file-checks) s'appliquent au firmware qu'il contient.

Quand **Fichier vérifié** s'affiche, cliquez sur **Continuer**. Le fichier n'est modifié en rien : c'est la compilation d'origine de l'auteur.

Si la récupération échoue (pas de connexion, fichier modifié), cliquez sur **Obtenir le firmware** pour réessayer. **Utiliser mon propre fichier** vous permet de déposer un ZIP ou un `.bin` que vous avez déjà, par exemple une version plus récente prise sur la page de l'auteur, ou une ancienne version que vous préférez ([comment](#older-release)) ; il passe par les mêmes vérifications.
::: endif
::: if user-supplied
![Étape 2 : déposer le fichier](assets/flasher-2-fr.webp)

1. Cliquez sur le grand bouton **Télécharger**. Il pointe directement vers le fichier de l'auteur pour la variante choisie (`targetTinySA.zip` sans Bluetooth, sur le site de Berndt ; `targetBLEtest.zip` avec Bluetooth, via le lien Dropbox de l'auteur). Le flasheur n'héberge ni ne relaie le fichier.
2. Déposez le ZIP téléchargé sur le flasheur, ou cliquez sur la zone de dépôt pour le choisir. Vous pouvez aussi déposer le `.bin` contenu dans le ZIP.

Si vous préférez, **ou ouvrir la page de téléchargement de l'auteur** vous amène à la section de téléchargement de la page de Berndt.

> [!TIP]
> Le site de Berndt est en HTTP simple. Chrome et Edge peuvent dire que le téléchargement « n'est pas sécurisé » : ouvrez la liste des téléchargements et choisissez **Conserver**. Le flasheur vérifie de toute façon le SHA-256 du fichier avant toute écriture.

Le fichier est ouvert **dans votre navigateur**, jamais envoyé. Le flasheur lance alors toutes les vérifications décrites dans [Les vérifications expliquées](#file-checks).
::: endif

Le verdict :

- **Fichier vérifié** (vert) : le fichier est intact et son SHA-256 correspond à une version connue. Cliquez sur **Continuer**.
- **Fichier inconnu** (orange) : l'image est valide mais absente du catalogue, par exemple une ancienne version que vous préférez ou une version plus récente pas encore vérifiée. Vous devez cocher une case explicite « Je comprends le risque » pour continuer. Voir [Fichiers inconnus](#unknown-file).
- **Fichier refusé** (rouge) : le fichier est abîmé, n'est pas une image ESP32-S3 fusionnée, ou ne correspond pas à la variante choisie. L'installation est impossible.

Cliquez sur **N vérifications réussies** pour voir la liste détaillée et le SHA-256 du fichier.

### Étape 3 : connecter et installer {#step-install}

![Étape 3 : brancher, allumer, flasher](assets/flasher-3-fr.webp)

Les trois cartes vous suivent : **Allumez la radio** est mise en avant tant que la radio n'est pas connectée, puis les cartes passent au vert et **Connectez-vous et choisissez son port** prend le relais.

1. **Branchez** la radio avec un câble USB de données.
2. **Allumez la radio.** Une radio éteinte n'apparaît pas comme port série et ne peut pas être détectée. C'est la cause de problème la plus fréquente.
3. Cliquez sur **Connecter** et choisissez le port dans la liste du navigateur. Il s'appelle souvent « USB JTAG/serial debug unit » ou affiche l'identifiant `303a:1001`.

Le flasheur dialogue avec le bootloader de l'ESP32-S3 et affiche la puce, la taille de sa flash et son adresse MAC. Il **refuse** de continuer si la puce n'est pas un ESP32-S3, si la taille de la flash est illisible ou si elle est trop petite pour l'image.

> [!NOTE]
> Quand le flasheur se connecte, l'**écran de la radio s'éteint**. C'est normal : la puce est passée en mode téléchargement. Il revient après l'installation, quand vous éteignez puis rallumez la radio.

Une fois connectée, une ligne discrète sous le nom de la radio propose **Gardez d'abord une copie de votre radio** ([sauvegarde web](#web-backup)) : facultatif, mais c'est le seul moyen de retrouver exactement ce qu'il y a aujourd'hui sur la radio.

4. Cliquez sur **Installer**. Une fenêtre de confirmation résume ce qui va être écrit et où. Cochez **J'ai compris que mes réglages seront réinitialisés**, puis **Installer maintenant**.
5. La barre de progression montre l'écriture, puis la vérification. Ne **débranchez pas** la radio pendant ce temps.
6. Quand **C'est fait !** s'affiche, éteignez puis rallumez la radio.

![C'est fait : l'écran de réussite](assets/flasher-4-fr.webp)

L'écran de réussite remplace les étapes : une courte pluie de confettis (absente si votre système demande de réduire les animations), le MD5 des données écrites, et le nombre d'installations vérifiées faites avec ce flasheur (voir [Confidentialité](#privacy)). **Flasher une autre radio** repart de l'étape 1, comme une nouvelle visite : le port est libéré et vous choisissez à nouveau le firmware (avec ou sans Bluetooth) pour la radio suivante.

### Ce qui se passe pendant l'installation {#what-happens}

1. L'image est écrite **uniquement à l'adresse 0x0**. Le flasheur refuse toute autre adresse.
2. La taille, le mode et la fréquence de flash inscrits dans l'en-tête sont **conservés tels quels** (le binaire de l'auteur n'est jamais modifié).
3. Les données sont envoyées compressées, puis la puce calcule le **MD5** de la zone écrite.
4. Le flasheur compare ce MD5 avec celui du fichier. S'ils diffèrent, il signale une erreur et vous demande de recommencer.
5. **Version Bluetooth reconnue par le catalogue uniquement :** le flasheur ajoute deux fichiers vides, `ble` et `noserial`, sur le disque USB de la radio (cette version en a besoin, voir [plus bas](#ble-files)). Il lit d'abord le disque, ne modifie que sa liste de fichiers (un bloc de 4 Ko), la vérifie par MD5 et remet l'original si la vérification échoue. Les fichiers déjà présents sont conservés. Si le disque ne peut pas être modifié sans risque (par exemple après une installation propre, quand il n'existe pas encore), rien n'est écrit et l'écran de réussite vous invite à les créer à la main.
6. La radio est redémarrée et le flasheur se déconnecte.
::: if hosted
7. Seulement à ce moment, la page ajoute un au compteur anonyme d'installations (voir [Confidentialité](#privacy)).
::: endif

### Après l'installation {#after-install}

- Éteignez et rallumez la radio. Le premier démarrage peut prendre quelques secondes de plus.
- Vos réglages sont revenus aux valeurs par défaut : réglez à nouveau le volume, les bandes et les options, ou [remettez vos mémoires exportées](#import-memories).
- **Vérifiez quelle version tourne.** Le firmware n'a pas de numéro de version, seulement une date de compilation. Ouvrez le menu **10 BAND** et allez à sa dernière entrée : elle affiche **SW** sur la version de novembre 2026 et **ALL** sur celle de février 2026. Sur la console série USB, `?` répond aussi par une ligne d'état (versions d'octobre 2026 et après).
- **Les fichiers d'import restés sur le disque s'appliquent à nouveau.** Un `mem.txt`, `setting.txt` ou `user.txt` encore présent sur le disque USB de la radio est relu au premier démarrage après l'installation. C'est pratique pour retrouver ses mémoires, mais retirez ces fichiers une fois appliqués ([détails](#import-memories)).
- Les fichiers du disque USB de la radio sont normalement toujours là (voir plus bas). Avec la version Bluetooth, `ble` et `noserial` y ont été ajoutés.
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
| Disque FAT (0x290000) | fichiers du disque USB de la radio | **normalement conservés** (version Bluetooth : `ble` et `noserial` ajoutés) | **supprimés** |

### Le disque USB de la radio {#usb-drive}

Le firmware transforme une partie de la flash (environ 1,3 à 1,4 Mo) en petit disque USB, où il range ses fichiers.

1. **Éteignez** la radio.
2. **Maintenez la molette** (l'encodeur) enfoncée et allumez la radio : un symbole de disque apparaît à l'écran.
3. Branchez un câble de **données**. L'ordinateur affiche un nouveau disque amovible (souvent **NO NAME**). Si rien n'apparaît, débranchez et rebranchez le câble, radio allumée. Un téléphone ou une tablette marche aussi, avec un câble USB-C vers USB-C (OTG).
4. Copiez les fichiers à la **racine** du disque, avec un éditeur de texte brut pour les `.txt`.
5. **Éjectez** le disque, puis éteignez et rallumez la radio **sans** tenir la molette pour l'utiliser comme radio.

> [!TIP]
> Sur Mac, les fichiers supprimés vont dans un dossier caché `.Trashes` sur le disque, et le Finder ajoute des fichiers compagnons `._` de 4 Ko chacun. Sur un disque aussi petit, ils le remplissent vite : videz la Corbeille avant d'éjecter.

### Exporter mémoires et réglages d'abord {#export-memories}

Le firmware écrit lui-même ses exports sur son disque USB. Faites-le en **marche normale** (radio allumée sans tenir la molette), pas en mode disque :

1. Vérifiez que le menu **07 SoftMute** n'est **pas à 0** (1 par défaut). À 0, les étapes ci-dessous ne font qu'**afficher** le fichier à l'écran et n'écrivent rien : c'est la cause la plus fréquente d'un export manquant.
2. Réglez le menu **12 Backlight** sur le numéro de l'export voulu, puis **maintenez la molette** jusqu'à ce que **Freeze** apparaisse (environ 3,5 s). Aucun message ne le confirme.

| Backlight | Fichier écrit | Contenu |
|---|---|---|
| 51 | `memo.txt` | les 64 mémoires |
| 52 | `stations.txt` | la liste des stations AM (utile si vous aviez chargé la vôtre) |
| 54 | `settings.txt` | les réglages (expérimental) |

3. Remettez Backlight et SoftMute à vos valeurs habituelles.
4. Redémarrez en [mode disque](#usb-drive) et copiez les fichiers sur votre ordinateur avant l'installation.

Sur la console série USB, `4` affiche aussi les mémoires.

### Remettre vos mémoires après l'installation {#import-memories}

La radio lit trois fichiers d'**import** à chaque démarrage normal. Chacun est une copie d'un export, renommée, dont la première ligne est un nombre fixe :

| Export | Renommer la copie en | Première ligne | Effet |
|---|---|---|---|
| `memo.txt` | `mem.txt` | `9999` | réécrit les emplacements de mémoire qu'il liste |
| `stations.txt` | `user.txt` | `9998` | remplace la liste de stations AM intégrée |
| `settings.txt` | `setting.txt` | `9997` | impose les réglages qu'il liste (expérimental) |

1. En [mode disque](#usb-drive), copiez par exemple `memo.txt` à la racine du disque sous le nom `mem.txt`.
2. Éjectez, puis allumez la radio normalement : les mémoires sont revenues.
3. **Retirez ensuite `mem.txt`** du disque. Sinon il réécrit les mêmes emplacements à **chaque** démarrage, et vos changements suivants sont perdus. Le retirer n'annule pas ce qu'il a déjà écrit.

Retirer `user.txt` rétablit la liste de stations intégrée.

### Installation standard ou propre {#standard-vs-clean}

| | Standard (par défaut) | Installation propre |
|---|---|---|
| Effacement préalable | non | **toute la flash** |
| Réglages | réinitialisés | réinitialisés |
| Fichiers du disque USB | normalement conservés | **supprimés** |
| Quand l'utiliser | toujours, en premier | seulement si le firmware se comporte mal après une installation standard |

L'installation propre se trouve dans **Avancé** à l'étape 3. Elle est désactivée par défaut et demande une **seconde confirmation** dans la fenêtre d'installation.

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
| Fichiers du disque USB conservés | L'image se termine avant la partition FAT : une installation standard n'y touche pas. Avec la version Bluetooth, le flasheur ajoute seulement deux fichiers vides à la liste des fichiers du disque. |

### Installer une ancienne version {#older-release}

Vous préférez une ancienne version du firmware de Berndt, parce qu'elle convient mieux à votre usage ou à votre V1, V2 ou V3 ? Vous pouvez l'installer, à condition d'avoir gardé le fichier (ZIP ou `.bin`) :

1. À l'étape 2, cliquez sur **Utiliser mon propre fichier** et déposez le fichier.
2. Le flasheur vérifie sa structure, puis compare son SHA-256 au catalogue :
   - **connu** (une version répertoriée depuis décembre 2026) : il s'affiche avec sa date, comme la version actuelle ;
   - **inconnu** : vous voyez **Fichier inconnu** et devez cocher **Je comprends le risque** pour continuer. Détails juste en dessous.
3. Confirmez et installez comme d'habitude. Les réglages de la radio sont réinitialisés (comme pour toute installation) ; les fichiers de son disque USB sont conservés.

Ce qui est refusé, quelle que soit la version : un `.bin` « application seule » (prévu pour 0x10000), une image pour une autre puce que l'ESP32-S3, un fichier abîmé ou trop gros pour la flash. Ce site n'héberge pas les anciennes versions : l'auteur ne les publie plus.

### Fichiers inconnus {#unknown-file}

Un fichier qui passe toutes les vérifications de structure mais dont le SHA-256 **n'est pas dans le catalogue** apparaît comme **Fichier inconnu**. Ce peut être une **ancienne version** de l'auteur que vous avez gardée parce qu'elle convient mieux à votre usage ou à votre radio (V1, V2, V3…), une nouvelle version pas encore ajoutée au catalogue, ou un fichier modifié. Vous pouvez quand même l'installer après avoir coché **Je comprends le risque et je veux utiliser ce fichier non vérifié**, mais personne ne l'a testé avec ce flasheur.

- Les vérifications de structure s'appliquent quand même : image complète ESP32-S3 pour l'adresse 0x0, bootloader, table de partitions et application intacts, taille compatible. Un `.bin` « application seule » (prévu pour 0x10000) est refusé.
- L'auteur ne publie pas d'empreinte SHA-256 pour ses fichiers, et ses anciennes versions ne sont plus en ligne : ce site ne peut donc pas vérifier une version antérieure à décembre 2026.
- Depuis décembre 2026, chaque version repérée sur la page de l'auteur reste dans le catalogue, même quand il la remplace. Une ancienne version téléchargée à partir de cette date sera donc **reconnue** (sans case à cocher), tant que le fichier n'a pas été modifié.
- Avec un fichier inconnu, le flasheur **n'ajoute pas** `ble` et `noserial` (une ancienne version peut ne pas les utiliser). Si votre version Bluetooth en a besoin, créez-les à la main ([comment](#ble-files)).

### Variante qui ne correspond pas {#variant-mismatch}

Si vous avez choisi « Sans Bluetooth » et déposez la version Bluetooth (ou l'inverse), le flasheur signale l'incohérence et bloque l'installation. Revenez à l'étape 1 ou déposez le bon fichier.

## Variantes et compatibilité {#variants}

Berndt publie deux versions du même firmware :

| | Sans Bluetooth (recommandée) | Avec Bluetooth (expérimentale) |
|---|---|---|
| Archive / binaire | `targetTinySA.zip` / `targetRemoteNoBLE.bin` | `targetBLEtest.zip` / `targetBLEtest.bin` |
| Décodeurs CW et RTTY | oui, **avec une liaison audio vers la GPIO 11** (d'usine sur le V4b, sinon un [fil](#hardware-mods)) | oui, **avec une liaison audio vers la GPIO 11** (d'usine sur le V4b, sinon un [fil](#hardware-mods)) |
| Décodeurs SSTV et WeFAX | oui, **avec le mod micro I2S** | non |
| Spectre audio et cascade avec pics (I2S) | oui, **avec le mod micro I2S** | **non** (pas d'I2S dans cette version) |
| Contrôle à distance par USB série | oui | oui |
| Contrôle à distance par Bluetooth LE | non | oui |
| Intégration TinySA (expérimentale) | oui | oui |
| RAM libre | normale | très faible, peut être instable |
| Consommation | normale | plus élevée quand le BLE est actif |

### Pourquoi choisir la version Bluetooth ? {#why-ble}

La version **sans Bluetooth** convient à la plupart des gens : gardez-la, sauf si l'un de ces trois usages est la raison pour laquelle vous voulez cette radio.

| Usage | Ce que le Bluetooth vous apporte |
|---|---|
| **Piloter la radio depuis un téléphone ou une tablette** | Envoyer à la radio les mêmes commandes série qu'en USB, depuis une application de terminal série Bluetooth LE (la radio apparaît comme un périphérique « Nordic UART »), sans câble. |
| **Envoyer des séquences de commandes** | Coller plusieurs commandes d'un coup (sur plusieurs lignes) : la radio les exécute l'une après l'autre, toujours sans câble. |
| **Secourir une radio à l'encodeur usé ou cassé** | Continuer à utiliser la radio quand son bouton ne répond plus. **C'est le but principal de l'auteur pour cette version** : il la présente comme un programme de secours pour ces radios. |

Un bonus dans les trois cas : sans câble USB branché, la réception **n'est pas perturbée** par l'ordinateur pendant que vous pilotez la radio.

Ce que vous perdez en échange (la liste de l'auteur lui-même) :

- **Pas d'I2S** : ni SSTV, ni WeFAX, ni spectre audio, même avec le [mod micro](#i2s-mod).
- **Très peu de mémoire libre** : la radio peut être moins stable, et la mémoire tampon des commandes reçues est petite (environ 2 000 caractères).
- **Consommation plus élevée** quand le Bluetooth est actif (le mode **Slow** de la radio reste utilisable).
- **Évolutions peu probables** : l'auteur indique que cette version ne sera sans doute pas développée davantage, car le Bluetooth et les futures fonctions risquent de ne pas tenir ensemble.
- Le Bluetooth LE est fait pour de petites quantités de données et se perturbe facilement avec de si petites antennes : gardez un câble USB sous la main.

**En bref :** choisissez le Bluetooth seulement si vous avez besoin de piloter la radio sans fil, ou si son encodeur flanche. Sinon, gardez la version sans Bluetooth. Vous pouvez changer à tout moment en installant l'autre version (réglages et mémoires sont réinitialisés à chaque fois, voir [Ce qui est effacé](#what-is-erased)).

### Compatibilité par radio {#compatibility}

{{catalog:compat}}

Les deux versions peuvent être installées sur toutes les radios : l'auteur indique que son firmware fonctionne sur tous ces appareils. Le tableau dit seulement **qui a testé quoi**. Il provient du catalogue du flasheur. Détecter un ESP32-S3 ne garantit pas la compatibilité avec toutes les révisions matérielles.

### Sur quelles radios il fonctionne {#other-radios}

L'auteur **ne publie pas** de liste de marques ou de modèles. Voici ce qu'il dit du matériel pour lequel son firmware est fait :

| Radio | Ce qu'en dit l'auteur | Testé |
|---|---|---|
| Le **récepteur de poche multibande ESP32-S3 + SI4732** d'origine (conception en matériel libre de Sunnygold, aussi appelé « Mini-Radio », l'ATS Mini V1) | Sa **plateforme de référence** : le firmware est écrit pour ce matériel V1 libre, avec les modifications décrites dans [Modifications matérielles](#hardware-mods). | les deux versions, par l'auteur |
| **ATS Mini V2 et V3**, y compris les V3 d'AMNVOLT | Il possède les versions **V1 à V3**. Il a aussi décodé du RTTY sur une V3 à l'entrée d'antenne modifiée en haute impédance (hi-Z). | les deux versions sur la V3, par l'auteur |
| **ATS Mini V4** | Il n'a **pas de V4** ni de schéma officiel. Son firmware y fonctionne comme sur les autres. | sans Bluetooth : validée avec ce flasheur ; avec Bluetooth : **fonctionne** d'après un premier test du mainteneur, pas encore validée |
| **Copies compatibles** du matériel V1 libre | Le firmware vise le matériel V1 « et les compatibles ». Il prévient que le support à long terme des itérations commerciales (AMNVOLT) n'est pas garanti. | non testé |

Un autre récepteur n'est un candidat raisonnable que s'il reprend la conception V1 libre :

- un microcontrôleur **ESP32-S3** avec **au moins 4 Mo de flash** (le flasheur vérifie les deux et refuse sinon) ;
- une puce radio **SI4732** (ou SI4735) ;
- le même câblage que la V1 : écran couleur de **320 × 170** pixels, encodeur rotatif avec bouton, amplificateur audio et haut-parleur ;
- un port **USB-C** qui apparaît comme le port série USB propre à l'ESP32-S3 (`303a:1001`).

> [!WARNING]
> Un récepteur construit autour d'un **autre microcontrôleur** (par exemple la famille classique ATS-20 / ATS-25, qui utilise d'autres puces) n'est **pas** compatible : le flasheur refuse tout ce qui n'est pas un ESP32-S3. Une radio avec un ESP32-S3 mais un **câblage différent** peut démarrer avec un écran noir ou un encodeur inactif. [Sauvegardez d'abord](#backup) : avec une sauvegarde, vous pouvez toujours revenir en arrière.

### Bluetooth sur l'ATS Mini V4 {#ble-on-v4}

La version Bluetooth est proposée sur toutes les radios, V4 comprise, car le firmware de l'auteur fonctionne sur toutes. L'auteur l'a développée et testée **sur V1 et V3** : il n'a jamais eu de V4. Le 15 décembre 2026, le mainteneur l'a installée sur son V4 avec ce flasheur (`ble` et `noserial` créés par le flasheur), et **le Bluetooth fonctionne**. C'est un premier test unique : les autres fonctions de cette version n'ont pas été vérifiées une à une, elle n'est donc pas encore marquée validée. Elle laisse aussi très peu de mémoire libre. Sur un V4 :

- [sauvegardez](#backup) d'abord ;
- suivez [Après l'installation de la version Bluetooth](#ble-setup) ;
- en cas de souci, réinstallez la version **sans Bluetooth** : l'USB continue de fonctionner, et cette version est validée sur un V4.

### Modifications matérielles utilisées par l'auteur {#hardware-mods}

Le firmware fonctionne sur une radio non modifiée, mais deux fonctions demandent une petite modification matérielle. L'auteur développe et teste avec les deux, sur V1 et V3, compilé avec un ancien cœur Arduino ESP32-S3 ; les réglages sont optimisés pour exactement cette configuration, et un autre chemin audio peut demander d'autres paramètres.

- **Décodeurs CW et RTTY : un fil vers la GPIO 11.** Pour que l'ESP32-S3 entende le son, un simple fil doit relier la **broche 8 du circuit amplificateur audio** à l'**IO11** de l'ESP32-S3. Sans lui, les décodeurs ne reçoivent rien. Avec lui, les tons autour de 1 kHz sont détectés à partir du volume **30**. L'**ATS Mini V4b** a déjà cette liaison d'usine : voir [V4, V4a et V4b](#v4-revisions).
- **SSTV, WeFAX, le spectre audio et sa cascade rapide : le micro I2S** (section suivante, version sans Bluetooth uniquement).

> [!WARNING]
> Ce sont des modifications à l'intérieur de la radio, à vos risques. L'auteur les documente pour le matériel ouvert V1. Il n'a ni V4 ni schéma officiel du V4, et il indique que le support à long terme des variantes commerciales (AMNVOLT) n'est pas garanti.

### ATS Mini V4, V4a et V4b {#v4-revisions}

Le V4 existe en trois révisions de carte. Elles font tourner le même firmware ; elles ne diffèrent que par la liaison audio dont ont besoin les décodeurs CW et RTTY. D'après Peter Neufeld (repris par [Wellenplan](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/check-on-your-radio)) :

| Révision | Liaison audio vers la GPIO 11 | Décodeurs CW et RTTY |
|---|---|---|
| V4 | aucune | demandent une modification matérielle |
| V4a | résistance seule | non documenté |
| V4b | résistance et condensateur, d'usine | marchent sans modification |

Les annonces des vendeurs mentionnent le V4a à partir de décembre 2025 et le V4b à partir de janvier 2026, mais d'anciens stocks peuvent être vendus sous un nom plus récent. Le boîtier métallique cache la carte : le plus simple pour savoir est un **test à 1 kHz**, sans rien ouvrir :

1. Allumez la radio normalement et réglez une station AM puissante (par exemple vers 17490 kHz en journée).
2. Passez en mode **USB** et descendez de **1 kHz**.
3. Ouvrez le menu **20 Decoder** et choisissez **Tune/BL**, volume à **30** ou plus. Affinez avec le BFO.
4. Si le **rétroéclairage clignote ou s'éclaircit** avec le ton, la liaison audio existe : les décodeurs peuvent marcher. S'il ne réagit jamais, votre radio n'a pas de liaison.

> [!WARNING]
> Ne modifiez pas un V4 d'après le câblage du V1/V3 : les cartes diffèrent. Un autre guide affirme que le V4 décode d'origine, ce qui contredit le tableau de Neufeld. Fiez-vous au test à 1 kHz sur votre propre radio.

### Le mod micro I2S {#i2s-mod}

Le décodage SSTV et WeFAX, ainsi que le spectre audio et sa cascade rapide, demandent un micro I2S **INMP441** relié aux **GPIO 12, 13 et 14**, plus le 3,3 V et la masse, comme décrit par l'auteur sur un V1. Sans lui, ces fonctions n'ont pas d'entrée audio. La version Bluetooth n'a pas du tout d'I2S : aucune d'elles n'y est disponible, même avec le micro. Des fils non blindés peuvent perturber la réception quand un décodeur I2S tourne.

### Après l'installation de la version Bluetooth {#ble-setup}

Rappel de ce que cette version ne fait pas : elle n'a **pas d'I2S**, donc **ni SSTV, ni WeFAX, ni spectre audio**, même avec le mod micro, et très peu de mémoire libre. Les décodeurs CW et RTTY fonctionnent toujours avec le [fil GPIO 11](#hardware-mods).

Elle demande quelques étapes en plus, sinon elle semblera ne pas fonctionner :

1. Le disque USB de la radio doit contenir deux fichiers vides (sans extension) nommés **`noserial`** et **`ble`**. **Le flasheur les crée pour vous** juste après l'installation, et l'écran de réussite le confirme. S'il n'a pas pu (l'écran dit alors pourquoi), créez-les à la main ([comment](#ble-files)). L'auteur recommande vivement `noserial`, et a constaté qu'après une installation neuve le Bluetooth ne pouvait être activé qu'une fois **les deux** fichiers présents, faute de mémoire.
2. Avec `ble`, le Bluetooth s'active tout seul **30 secondes** après l'allumage, tant que vous ne touchez pas à l'encodeur.
3. Pour l'activer à la main : **Backlight 43**, puis un **appui long sur Freeze**. Un symbole BLE gris apparaît et devient bleu quand un appareil est connecté.
4. Connectez-vous avec une application de terminal série Bluetooth LE (la radio se comporte comme un périphérique UART Nordic). Les commandes série habituelles fonctionnent en Bluetooth.

> [!WARNING]
> Le Bluetooth LE est fait pour de petites quantités de données et se perturbe facilement avec de si petites antennes. Si vous comptez dessus pour piloter une radio à l'encodeur défaillant, gardez un câble USB sous la main : sinon vous pouvez vous retrouver bloqué.

#### Créer `ble` et `noserial` {#ble-files}

Uniquement si le flasheur n'a pas pu les créer (l'écran de réussite le dit). Branchez la radio, puis **maintenez l'encodeur enfoncé en l'allumant** : son disque USB apparaît sur l'ordinateur (environ 1,4 Mo, souvent nommé **NO NAME**). Créez les deux fichiers vides à la racine du disque, puis éjectez-le avant de débrancher. Les fichiers déjà présents ne sont pas modifiés.

::: os
```powershell windows
# remplacez E: par la lettre du disque de la radio (voir l'Explorateur de fichiers)
$d = "E:"
New-Item -ItemType File -Path "$d\ble", "$d\noserial" -Force
Get-ChildItem $d
```
```zsh macos
# le disque s'appelle en général « NO NAME » dans le Finder ; adaptez si le vôtre a un autre nom
touch "/Volumes/NO NAME/ble" "/Volumes/NO NAME/noserial"
ls -l "/Volumes/NO NAME"
diskutil eject "/Volumes/NO NAME"
```
```fish linux
lsblk -o NAME,SIZE,LABEL,MOUNTPOINTS   # le disque de la radio est celui d'environ 1,4 Mo
set d /run/media/$USER/XXXX-XXXX       # son point de montage dans la liste (/media/$USER/… sous Ubuntu)
touch $d/ble $d/noserial
ls -l $d
sync
```
```bash linux
lsblk -o NAME,SIZE,LABEL,MOUNTPOINTS   # le disque de la radio est celui d'environ 1,4 Mo
d=/run/media/$USER/XXXX-XXXX           # son point de montage dans la liste (/media/$USER/… sous Ubuntu)
touch "$d/ble" "$d/noserial"
ls -l "$d"
sync
```
:::

Sans terminal : dans le gestionnaire de fichiers, créez un nouveau fichier texte vide, nommez-le `ble` (sans le `.txt`), puis faites de même pour `noserial`. Sous Windows, activez d'abord **Affichage → Extensions de noms de fichiers**, pour que le `.txt` caché ne reste pas.

## Versions du firmware {#releases}

{{catalog:releases}}

Les noms de version sont ceux de l'auteur. Ce projet n'invente jamais de numéro de version : Berndt identifie ses compilations par une date et une description.

### Statuts des versions {#statuses}

1. **Détectée** : un nouveau fichier ou une nouvelle empreinte a été trouvé sur la page de l'auteur.
2. **En attente de validation** : l'archive a passé les vérifications automatiques et attend un test sur du vrai matériel.
3. **Validée** : installée et testée à la main sur du vrai matériel.

Le flasheur propose la dernière version **validée** de chaque variante. Quand l'auteur remplace son fichier, l'ancien ne peut plus être servi : il est marqué **plus diffusée par l'auteur** (toujours reconnu par son SHA-256), et la nouvelle version est proposée en attendant son test sur du matériel. Les deux variantes sont suivies séparément.

### Être prévenu des nouvelles versions {#notifications}

Trois façons, toutes facultatives. Choisissez celle qui vous convient, ou aucune : le flasheur fonctionne pareil. Rien n'est annoncé avant que la nouvelle version soit vérifiée et publiée ici.

> [!TIP]
> **Jamais de cookie.** Aucune de ces options ne vous demande d'accepter un cookie, et le site n'en utilise aucun. GitHub sait seulement ce que vous choisissez de suivre avec votre propre compte ; un lecteur de flux télécharge seulement une liste publique de versions, comme n'importe quel visiteur ; la pastille est une note gardée par votre propre navigateur, qui ne quitte jamais votre ordinateur. Aucun compte n'est nécessaire pour le flux ni pour la pastille.

| Option | Comment elle vous prévient | Ce qu'il vous faut | Ce qui est partagé |
|---|---|---|---|
| Releases GitHub | E-mail ou application GitHub, envoyés par GitHub | Un compte GitHub gratuit | Rien avec ce site ; GitHub sait que vous suivez le projet |
| Flux Atom | Votre lecteur consulte la liste de temps en temps | N'importe quel lecteur RSS/Atom | Rien : le lecteur récupère un fichier public |
| Pastille sur la page | Affichée quand vous revenez sur le flasheur | Rien | Rien : la note reste dans votre navigateur |

**Sur GitHub.** Sur la [page du projet](https://github.com/Pierre747/ats-mini-berndt-web-flasher), cliquez sur **Watch**, puis **Custom**, cochez **Releases** et cliquez sur **Apply**. GitHub vous prévient alors de chaque nouvelle version (par e-mail ou dans son application, selon vos réglages de notifications GitHub). Il faut un compte GitHub gratuit. Chaque [release](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases) liste les versions, leur SHA-256 et un lien vers le flasheur. Les fichiers de firmware n'y sont jamais joints seuls. L'[appli Android](#android-app) et le [kit hors ligne](#offline-kit) ont leurs propres releases, nommées **Android app & offline kit**, une à chaque nouvelle version (nouveau firmware ou nouveau flasheur), avec des liens vers leur mode d'emploi : suivre les Releases vous prévient aussi de celles-là.

**Dans un lecteur de flux.** Ajoutez cette adresse à votre lecteur RSS/Atom (Feedly, Inoreader, NetNewsWire, Thunderbird…) :

**`https://ats-mini-berndt-web-flasher.netlify.app/releases.atom`**

La plupart des lecteurs le trouvent aussi tout seuls si vous leur donnez l'adresse du flasheur.

**Sur le flasheur lui-même.** Après une installation vérifiée, votre navigateur garde une toute petite note de la version installée. À votre visite suivante, si une version plus récente de la même variante est disponible, une petite pastille **Nouvelle version depuis votre dernier flash** apparaît en haut ; cliquez dessus pour l'installer. La note reste dans votre navigateur (localStorage) : ce n'est pas un cookie, elle n'est jamais envoyée à personne, et effacer les données du site la supprime.

## Sauvegarde et restauration {#backup}

> [!IMPORTANT]
> Une sauvegarde contient votre firmware, vos réglages et vos fichiers. Gardez-la sur votre ordinateur et sur un second support. **Ne l'envoyez jamais** sur GitHub ni sur aucun serveur.

### Sauvegarde depuis le navigateur {#web-backup}

À l'étape 3, connectez la radio. Sous le nom de la radio, une ligne discrète propose **Gardez d'abord une copie de votre radio** (elle disparaît une fois la sauvegarde faite ou l'installation terminée) ; la même sauvegarde reste toujours dans **Avancé → Sauvegarder toute la flash**. Le flasheur :

1. lit toute la flash (4, 8 ou 16 Mo selon votre radio),
2. demande à la puce de calculer le MD5 de la même zone et le compare à ce qu'il a reçu,
3. enregistre le fichier dans votre dossier **Téléchargements** sous le nom `ats-mini-backup-<MAC>-<date>.bin`, avec à côté un petit fichier `.sha256` (même format que `sha256sum`), et affiche son SHA-256.

Le navigateur peut demander une fois si ce site peut **télécharger plusieurs fichiers** : acceptez, sinon le fichier `.sha256` n'est pas enregistré. Gardez les deux fichiers ensemble, sur votre ordinateur et sur un second support.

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

#### Depuis le navigateur {#web-restore}

1. Sur le premier écran, cliquez sur **Restaurer une sauvegarde** sous le choix du firmware (c'est aussi dans **Avancé** à l'étape d'installation).
2. Branchez et allumez la radio, cliquez sur **Connecter** et choisissez son port.
3. Cliquez sur **Choisir la sauvegarde** et sélectionnez le `.bin` **et** son `.sha256` ensemble (maintenez Ctrl, ou ⌘ sur Mac).
4. Le flasheur refuse le fichier s'il n'a pas exactement la taille de la flash de cette radio, s'il ne commence pas par un bootloader et une table de partitions ESP32-S3 valides, ou s'il ne correspond pas à son `.sha256`. Si le nom indique l'adresse MAC d'une autre radio, il vous prévient et demande de cocher une case.
5. Une fenêtre de confirmation montre le fichier, son SHA-256 et la radio. Cochez **Je comprends que tout ce qui est sur la radio sera remplacé**, puis **Restaurer maintenant**.
6. La barre montre l'écriture, puis **Vérification de toute la flash (MD5)** : cela peut durer jusqu'à deux minutes sans progression visible. Ne débranchez **pas** la radio.
7. **Sauvegarde restaurée** s'affiche avec le MD5 vérifié sur toute la flash. Éteignez puis rallumez la radio.

Testé sur un ATS Mini V4 (16 Mo) le 15 décembre 2026 depuis un ordinateur ; pas encore testé depuis un téléphone. La ligne de commande ci-dessous reste une solution de secours.

#### Avec esptool (ligne de commande) {#cli-restore}

Ouvrez un terminal où `ATS_PORT` et `ATS_BACKUP` sont définis (étapes 2 et 4), ou redéfinissez-les avec votre port et votre fichier de sauvegarde. Pour une sauvegarde faite dans le navigateur, placez-vous d'abord dans son dossier (`cd` vers vos Téléchargements) : son fichier `.sha256` nomme la sauvegarde sans dossier.

::: os
```powershell windows
$expected = ((Get-Content "$env:ATS_BACKUP.sha256" -Raw).Trim() -split '\s+')[0].ToLower()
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

Sur ordinateur, le flasheur utilise **Web Serial** ; sous Android, il utilise **WebUSB**. Seuls certains navigateurs les prennent en charge :

| Navigateur | Fonctionne |
|---|---|
| Chrome, Edge, Chromium, Opera (ordinateur, version 89+) | oui |
| Brave et autres navigateurs basés sur Chromium | Web Serial parfois désactivé ; non testé |
| Firefox, Safari | non |
| Navigateurs sur iPhone et iPad | non |
| Chrome sous Android (WebUSB) | oui, voir [Flasher depuis un téléphone Android](#android) |
| Autres navigateurs sous Android | non testé |

La page doit être servie en **HTTPS** (ou `localhost` pendant le développement).

- **Windows 10/11** : aucun pilote nécessaire ; la radio apparaît comme port COM.
- **macOS** : aucun pilote nécessaire ; le port est `/dev/cu.usbmodem…`.
- **Linux** : aucun pilote nécessaire, mais votre utilisateur doit avoir le droit d'ouvrir le port ([ci-dessous](#serial-port)).
- **ChromeOS** : fonctionne dans Chrome.

### Le port série de la radio sous Windows, macOS et Linux {#serial-port}

La radio utilise l'USB natif de l'ESP32-S3 (identifiant `303a:1001`). Aucun pilote n'est nécessaire, quel que soit le système. Dans la liste des ports de Chrome, elle s'appelle en général **USB JTAG/serial debug unit** ; débranchez la radio : l'entrée qui disparaît est la bonne.

| Système | Nom du port | Accès |
|---|---|---|
| Windows 10/11 | `COM3`, `COM4`… | ouvert à tout utilisateur |
| macOS | `/dev/cu.usbmodem…` | ouvert à l'utilisateur connecté |
| Linux | `/dev/ttyACM0` | votre utilisateur doit être dans le groupe du port (ci-dessous) |

Vérifiez que l'ordinateur voit la radio (branchée et allumée) :

::: os
```powershell windows
# affiche le port COM de la radio (identifiant USB Espressif 303A)
Get-CimInstance Win32_PnPEntity | Where-Object { $_.PNPDeviceID -like '*VID_303A*' } | Select-Object Name
```
```zsh macos
ls /dev/cu.usbmodem*
```
```fish linux
ls -l /dev/ttyACM*               # affiche aussi le groupe propriétaire
```
```bash linux
ls -l /dev/ttyACM*               # affiche aussi le groupe propriétaire
```
:::

Si rien ne s'affiche, c'est un problème de câble ou d'alimentation, pas d'accès : voir [Le port n'apparaît pas du tout](#no-port).

#### Linux : les droits {#linux-permissions}

Sous Linux, le groupe propriétaire du port dépend de la distribution :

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
sudo usermod -aG uucp $USER      # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout $USER   # Debian, Ubuntu, Mint, Fedora
# déconnectez-vous puis reconnectez-vous, puis vérifiez :
groups | string match -r 'uucp|dialout'
```
```bash linux
sudo usermod -aG uucp "$USER"    # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout "$USER" # Debian, Ubuntu, Mint, Fedora
# déconnectez-vous puis reconnectez-vous, puis vérifiez :
groups | grep -E 'uucp|dialout'
```
:::

> [!WARNING]
> N'utilisez **pas** `chmod 666` ni une règle udev avec `MODE="0666"` : tous les utilisateurs et tous les services de la machine pourraient ouvrir le port.

#### Tous les systèmes : un seul programme à la fois {#port-busy}

Un seul programme peut utiliser le port à la fois, sous Windows (« Accès refusé »), macOS (« Resource busy ») comme Linux. Fermez tout terminal série (Arduino IDE, CoolTerm, PuTTY, `screen`, `minicom`, un autre onglet) avant de vous connecter.

## Dépannage {#troubleshooting}

| Message | Que faire |
|---|---|
| Web Serial n'est pas disponible dans ce navigateur | Utilisez Chrome, Edge, Chromium ou Opera sur ordinateur, ou Chrome sous Android ([détails](#browsers)). |
| Web Serial nécessite une page sécurisée | Ouvrez le flasheur en `https://`. |
::: if hosted
| Le firmware n'a pas pu être téléchargé | Vérifiez votre connexion internet et cliquez sur **Obtenir le firmware**. Si l'échec persiste, utilisez **Utiliser mon propre fichier** avec le ZIP de la page de l'auteur. |
| Le fichier téléchargé ne correspond pas au catalogue / n'a pas la taille attendue | Le fichier a été modifié ou abîmé en route : il est refusé et rien n'est écrit. Rechargez la page et réessayez. Si cela continue, signalez-le sur GitHub. |
::: endif
::: if user-supplied
| Chrome dit que le téléchargement n'est pas sécurisé | Le site de l'auteur est en HTTP. Choisissez **Conserver** dans la liste des téléchargements ; le fichier est ensuite vérifié par SHA-256. |
::: endif
| Aucun port série n'a été sélectionné | Cliquez à nouveau sur Connecter et choisissez le port. Si la liste est vide, voir « La radio n'a pas répondu ». |
| Le port série n'a pas pu être ouvert | Un autre programme utilise le port : fermez les terminaux série, l'Arduino IDE ou un autre onglet. Sous Linux, vérifiez les [droits](#linux-permissions). |
| La radio n'a pas répondu en 25 secondes | Le plus souvent un **mauvais port** : un port sans radio derrière (Bluetooth, autre appareil). Le flasheur abandonne après 25 s, libère le port et Retour redevient utilisable. Cliquez sur Connecter et choisissez le port de la radio (souvent « USB JTAG/serial debug unit » ; débranchez la radio pour voir quelle entrée disparaît). Vérifiez ensuite qu'elle est allumée, avec un câble de données. |
| La radio n'a pas répondu | La radio est-elle **allumée** ? Le câble est-il un câble de **données** ? Essayez un autre port USB. Si cela échoue encore, forcez le mode téléchargement ([Récupération](#recovery)). |
| L'appareil connecté n'est pas un ESP32-S3 | Mauvais port choisi, ou ce n'est pas un ATS Mini. L'installation est bloquée volontairement. |
| La taille de la flash n'a pas pu être détectée | L'installation est bloquée par sécurité. Débranchez, éteignez et rallumez la radio, puis réessayez. |
| La mémoire flash est trop petite | Cette image demande au moins 4 Mo de flash. |
| Les données écrites ne correspondent pas au fichier | Ne débranchez pas la radio. Réinstallez. Si cela persiste, essayez un autre câble ou un autre port. |
| La connexion USB a été perdue | Reconnectez et réinstallez. Si la radio ne démarre pas, voir [Récupération](#recovery). |
| Image d'application seule prévue pour 0x10000 | Vous avez déposé un fichier d'application seule (possible seulement avec **Utiliser mon propre fichier**). Utilisez l'image fusionnée du ZIP de Berndt. |
| SHA-256 absent du catalogue | Voir [Fichiers inconnus](#unknown-file). |
| Plusieurs fichiers .bin trouvés | L'archive n'est pas le ZIP d'origine de l'auteur. Déposez directement le `.bin`, ou retéléchargez le ZIP. |
| Les étapes restent sur « Allumez la radio » | La radio n'est pas encore connectée. Allumez-la, cliquez sur **Connecter** et choisissez son port ; la mise en avant passe à la suite dès que la puce répond. |
| Pas de numéro d'installation sous « C'est fait ! » | Le compteur n'a pas pu être joint (hors ligne, bloqué par une extension). La console du navigateur (F12, onglet Console) en donne la raison, sur une ligne qui commence par « Install counter ». Cela ne change rien à l'installation, vérifiée par MD5. |

> [!TIP]
> **Ne réinstallez pas pour régler un problème de réglages.** Si la radio se comporte bizarrement après une installation réussie (mémoires qui reviennent, réglages qui changent tout seuls), la cause est souvent un fichier d'import resté sur son disque USB. Retirez `mem.txt`, `setting.txt` ou `user.txt` ([détails](#import-memories)) et redémarrez normalement.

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
6. **Le disque USB n'apparaît plus.** La procédure de réparation de l'auteur utilise une image spéciale, `targetDRIVE.bin`, disponible sur sa page : effacer toute la flash, écrire `targetDRIVE.bin` en 0x0, allumer et laisser tourner plus de 10 secondes, éteindre, puis allumer encodeur enfoncé (l'écran affiche **USB DRIVE no files**), éteindre et rallumer, puis allumer encore une fois encodeur enfoncé : l'écran affiche maintenant **USB DRIVE test.txt file present**. Réinstallez ensuite le firmware. Cette image n'est pas dans notre catalogue : le flasheur l'affichera comme fichier inconnu.
7. **Revenir à une version précédente.** L'auteur propose aussi sur sa page la version précédente comme solution de repli (`targetSEEK.zip`, compilée le 21 février 2026), et un firmware historique de mai 2025. Ils ne sont pas non plus dans notre catalogue.

## Flasher depuis un téléphone Android {#android}

Le flasheur fonctionne aussi sur un téléphone ou une tablette **Android**, dans **Chrome**, sans application à installer. Sur téléphone, il dialogue avec la radio par **WebUSB** au lieu de Web Serial, avec les mêmes vérifications : puce, taille de la flash et MD5.

1. Reliez la radio au téléphone avec un adaptateur **USB-C OTG** ou un câble USB-C vers USB-C qui transporte les **données**, puis allumez la radio.
2. Ouvrez le flasheur dans **Chrome**. La pastille en haut indique **USB disponible (Android)**.
3. Suivez les mêmes étapes que sur ordinateur. Quand vous touchez **Connecter**, Chrome liste les appareils USB : choisissez la radio (**USB JTAG/serial debug unit**) et autorisez l'accès.
4. Les sauvegardes sont enregistrées dans le dossier **Téléchargements** du téléphone.

> [!NOTE]
> Testé avec un ATS Mini V4 (version sans Bluetooth) et, par l'auteur, avec un V3S (version Bluetooth) sur un Redmi Note 13 sous Android 14. Les autres navigateurs Android n'ont pas été testés. Sur iPhone ou iPad, il n'y a aucun moyen de flasher la radio.

### L'appli Android : sans internet, sans Google {#android-app}

Pour un téléphone qui doit pouvoir flasher **n'importe où, sans aucun réseau**, il existe aussi une **appli Android** : le même flasheur, avec à l'intérieur les deux fichiers de firmware actuels de l'auteur (non modifiés, avec son accord, revérifiés par SHA-256 avant chaque installation). C'est une **appli complète, 100 % hors ligne** : une fois sur le téléphone, elle n'a plus jamais rien à télécharger.

> [!TIP]
> Cette appli s'adresse surtout aux **aventuriers et aux preppers** : expéditions, coins isolés, coupures de courant ou de réseau, situations d'urgence. À la maison avec internet, le [flasheur web](https://ats-mini-berndt-web-flasher.netlify.app/) fait la même chose sans rien installer.

- **Aucune permission internet.** C'est Android lui-même qui empêche l'appli d'aller en ligne : elle ne peut rien envoyer ni rien recevoir. Les liens vers la documentation et le livre d'or ouvrent votre navigateur.
- **Sans Google.** Pas de Play Store, pas de services Google, aucun pistage, aucune publicité. Elle est publiée uniquement ici, sur GitHub, avec son code source.
- **Signée et vérifiable.** Chaque version est accompagnée de son SHA-256 et signée avec la clé du projet. N'importe qui peut [la reconstruire depuis le code source](#apk-build) et vérifier que c'est bien la même appli.

1. Sur le téléphone, téléchargez [ats-mini-berndt-flasher.apk](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest/download/ats-mini-berndt-flasher.apk) (aussi listé avec son SHA-256 sur la [page des versions](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest)).
   Si le téléchargement reste bloqué à 100 % (fréquent dans un onglet de navigateur ouvert depuis une autre appli, comme une messagerie ou un client mail), le fichier est en général déjà là : regardez dans **Fichiers**, **Téléchargements**. Sinon, ouvrez le lien dans le navigateur lui-même (**⋮**, puis **Ouvrir dans Chrome** ou **Ouvrir dans Brave**) et retéléchargez-le.
2. Ouvrez-le depuis la notification de téléchargement ou l'appli **Fichiers** et installez-le. Android affiche quelques avertissements en chemin : ils sont normaux pour toute appli qui ne vient pas du Play Store. [Pas à pas ci-dessous](#android-app-install).
3. Branchez la radio avec un adaptateur **USB-C OTG** ou un câble USB-C vers USB-C **de données**, ouvrez **ATS Flasher** et flashez comme d'habitude. Quand vous touchez **Connecter**, Android demande si **ATS Flasher** peut accéder à la radio : touchez **OK**. Il peut redemander après chaque débranchement, ou ne plus rien demander s'il se souvient de votre réponse : les deux sont normaux. Les sauvegardes sont enregistrées dans **Téléchargements**.

   ![Android demande si ATS Flasher peut accéder à la radio : touchez OK](assets/android-usb-access.webp)

> [!NOTE]
> Brancher la radio n'ouvre pas **ATS Flasher** tout seul, c'est voulu. Mais si une autre appli USB est installée sur le téléphone (un terminal série, une appli de radio maillée…), Android peut de temps en temps proposer d'ouvrir **cette** appli quand vous branchez la radio. Touchez **Annuler**, sans cocher **Toujours ouvrir**, puis ouvrez vous-même **ATS Flasher** et touchez **Connecter**.
>
> ![Une autre appli propose de gérer la radio : touchez Annuler](assets/android-usb-other-app.webp)

#### Installer pas à pas : les avertissements attendus {#android-app-install}

Android vous protège des applis trouvées sur internet, il vous demande donc de confirmer plusieurs fois. Ces écrans sont normaux pour une appli publiée en dehors du Play Store, comme celle-ci. Les intitulés varient un peu d'un téléphone à l'autre.

1. **Autoriser cette source, une seule fois.** La première fois, Android indique que, pour votre sécurité, votre téléphone n'est pas autorisé à installer des applis inconnues depuis cette source (le navigateur ou **Fichiers**). Touchez **Paramètres**, activez **Autoriser cette source** (ou **Octroi d'autorisation**), puis revenez en arrière.

   ![Autorisation requise : touchez Paramètres, puis autorisez cette source](assets/android-install-1-source.webp)

2. **Installer.** L'écran d'installation réapparaît : touchez **Installer**.

   ![Installer cette application ? Touchez Installer](assets/android-install-2-install.webp)

3. **Play Protect : installer sans analyser.** Play Protect, de Google, recommande ensuite une analyse, simplement parce que Google n'a jamais vu cette appli. Touchez **Plus de détails** pour déplier la fenêtre, faites défiler si besoin, puis touchez **Installer sans analyser**.

   ![Play Protect recommande une analyse : touchez Plus de détails, puis Installer sans analyser](assets/android-install-3-play-protect.webp)

   Ne choisissez pas **Analyser l'appli** : l'analyse passe par les serveurs de Google et, avec cette appli, elle se termine toujours par **Impossible de terminer l'analyse, vérifiez votre connexion Internet**, même quand le téléphone est connecté. Si cela arrive, touchez **Annuler et ne pas installer**, rouvrez l'APK et choisissez **Installer sans analyser**.

   ![L'analyse échoue toujours avec une fausse erreur de connexion](assets/android-install-4-scan-failed.webp)

4. L'appli apparaît sous le nom **ATS Flasher**. Vous pouvez désactiver **Autoriser cette source** dans les paramètres ensuite si vous le souhaitez.

> [!TIP]
> Pourquoi lui faire confiance malgré tout ? L'appli n'a **aucune permission internet** (Android l'affiche dans **Infos sur l'appli**, **Autorisations** : il n'y a rien à accorder à part l'accès USB), son code source est public et sa signature peut être [vérifiée](#android-app). Personne d'autre ne peut publier de mise à jour à sa place.

> [!NOTE]
> L'appli ne se met pas à jour toute seule (elle n'a pas internet). Une nouvelle version est publiée à chaque nouveau firmware et à chaque évolution du flasheur : retéléchargez-la et installez-la par-dessus l'ancienne. Android refuse une mise à jour signée par quelqu'un d'autre, ce qui vous protège d'une contrefaçon.
>
> Pour être prévenu des nouvelles versions et les installer d'un geste, utilisez **Obtainium** : voir [Mises à jour avec Obtainium](#android-app-updates).

> [!TIP]
> Pour vérifier le téléchargement sur un ordinateur, comparez son SHA-256 avec le fichier `.sha256` de la version, comme pour le [kit hors ligne](#offline-kit) (`Get-FileHash`, `shasum -a 256` ou `sha256sum` sur `ats-mini-berndt-flasher.apk`). Sur le téléphone, l'appli gratuite **AppVerifier** (F-Droid) affiche le SHA-256 du certificat de signature. Pour toutes les versions, il doit être :
>
> `8632500972f84f8161488148bb7d01601c0ad9a35536219bccbe904472e449f7`

> [!IMPORTANT]
> Google a annoncé que les téléphones Android certifiés refuseront peu à peu les applis de développeurs non enregistrés chez Google (dès septembre 2026 au Brésil, en Indonésie, à Singapour et en Thaïlande, partout à partir de 2027). Là où cela s'applique, Android propose une **procédure avancée** pour les utilisateurs expérimentés (un réglage à faire une fois, avec un temps d'attente), et l'installation depuis un ordinateur avec **ADB** continue de fonctionner. Le flasheur web dans Chrome n'est pas concerné.

#### Mises à jour avec Obtainium {#android-app-updates}

**Obtainium** est une appli gratuite et open source qui suit directement les versions GitHub : sans store, sans compte, sans Google. Chaque nouvelle version de l'appli (nouveau firmware ou nouveau flasheur) est publiée dans une release à elle, nommée **Android app & offline kit · r…**, où le numéro est le code de version de l'appli (visible aussi dans **Infos sur l'appli**, à la fin de la version, par exemple `0.1.0-r101`). Obtainium les voit toutes.

1. Installez Obtainium depuis [sa page GitHub](https://github.com/ImranR98/Obtainium) (ou depuis IzzyOnDroid).
2. Sur le téléphone, touchez le badge ci-dessous. Obtainium s'ouvre avec le flasheur déjà réglé (seulement les releases de l'appli, seulement `ats-mini-berndt-flasher.apk`) : touchez **Add**. Rien à taper.

<p class="store-badge"><a href="obtainium://app/%7B%22id%22%3A%22io.github.pierre747.atsflasher%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2FPierre747%2Fats-mini-berndt-web-flasher%22%2C%22author%22%3A%22Pierre747%22%2C%22name%22%3A%22ATS%20Mini%20Berndt%20Flasher%22%2C%22additionalSettings%22%3A%22%7B%5C%22includePrereleases%5C%22%3Afalse%2C%5C%22fallbackToOlderReleases%5C%22%3Atrue%2C%5C%22filterReleaseTitlesByRegEx%5C%22%3A%5C%22%5EAndroid%20app%5C%22%2C%5C%22apkFilterRegEx%5C%22%3A%5C%22ats-mini-berndt-flasher%5C%5C%5C%5C.apk%24%5C%22%2C%5C%22versionDetection%5C%22%3Afalse%7D%22%7D"><img src="assets/obtainium-badge.webp" alt="Get it on Obtainium" width="161" height="48"></a></p>

Le badge est un lien `obtainium://` direct : aucune page web entre les deux, rien n'est envoyé nulle part. Il ne marche que sur un téléphone où Obtainium est installé (étape 1).

Si rien ne se passe (Obtainium absent ou trop ancien, ou navigateur qui bloque ce genre de lien), ajoutez-le à la main : dans Obtainium, touchez **Add App**, collez `https://github.com/Pierre747/ats-mini-berndt-web-flasher`, touchez **Add**, et choisissez `ats-mini-berndt-flasher.apk` si on vous le demande.

Obtainium vérifie ensuite de temps en temps s'il y a une nouvelle version, vous prévient, et l'installe par-dessus l'ancienne d'un geste. Android vérifie toujours que la mise à jour est signée avec la même clé que l'appli installée.

> [!NOTE]
> Le dépôt publie aussi une release par version du **firmware** (nommée **Firmware …**), sans aucun fichier. Les releases de l'appli sont toujours publiées après elles : la release la plus récente est donc toujours celle de l'appli. Le badge filtre déjà sur ce titre ; à la main, le filtre de titre `^Android app` fait la même chose.

### Autre possibilité : la méthode de l'auteur avec deux applications {#android-apps}

Une fois [préparé pour une utilisation hors ligne](#offline), ou avec l'[appli Android](#android-app), le flasheur marche aussi sans internet sur un téléphone. L'auteur décrit une autre méthode, qui marche aussi partout une fois les applications et le fichier sur le téléphone, avec deux applications et un câble **USB-C OTG**. Elle n'a pas les vérifications de ce flasheur : lisez d'abord [Ce qui est effacé](#what-is-erased).

1. Installez **Serial USB Terminal** (Kai Morich) et **ESP32_Flash** depuis le Play Store.
2. Récupérez le ZIP dans la section de téléchargement de l'auteur et décompressez le `.bin` dans le dossier que Serial USB Terminal a créé dans Téléchargements (un gestionnaire de fichiers comme Total Commander le fait).
3. Dans Serial USB Terminal, avant de vous connecter : Settings, puis réglez **Flow control** sur DTR/DSR ou RTS/CTS.
4. Connectez-vous, puis utilisez les deux boutons de lignes (DTR/RTS) jusqu'à ce que la radio attende en **mode téléchargement**. Vous pouvez aussi ouvrir la radio et utiliser ses boutons BOOT/RESET.
5. Déconnectez-vous, ouvrez **ESP32_Flash**, choisissez **ESP32-S3**, mettez **Bootloader Auto** sur **OFF**, sélectionnez le `.bin` et indiquez **0x0000** comme adresse.
6. Appuyez sur **Flash** et lisez patiemment les messages. Éteignez puis rallumez ensuite la radio.

> [!IMPORTANT]
> N'utilisez que l'adresse **0x0000**, comme pour toute installation de ce firmware.

## L'utiliser sans internet {#offline}

Une fois préparé, le flasheur marche **sans aucun réseau** : sur le terrain, en mode avion, au milieu du Nevada. La page et cette documentation sont gardées dans votre navigateur.

::: if hosted
Les deux fichiers de firmware de l'auteur, déjà vérifiés par SHA-256, sont gardés aussi : environ 3 Mo en tout.
::: endif

> [!TIP]
> Trois façons, au choix : le flasheur installé (ci-dessous, ordinateur ou Android), le [kit hors ligne](#offline-kit) (un fichier sur une clé USB, ordinateur) ou l'[appli Android](#android-app) (téléphone, sans aucune permission internet).
::: if user-supplied
> [!NOTE]
> Le firmware n'est pas gardé par le flasheur : conservez le ZIP de l'auteur sur votre ordinateur ou votre téléphone, puis déposez-le à l'étape 2 comme d'habitude.
::: endif

### Le préparer tant que vous avez internet {#offline-prepare}

1. Ouvrez le flasheur une fois dans **Chrome, Edge, Chromium ou Opera** sur ordinateur, ou dans **Chrome** sous Android.
2. Attendez quelques secondes : tout s'enregistre en arrière-plan.
3. Conseillé : sous le choix du firmware, dans l'encadré **Pas de réseau sur le terrain ?**, cliquez sur **Installer**, sur ordinateur comme sous Android. S'il n'apparaît pas, passez par le menu du navigateur : **⋮** puis **Installer l'application** (ou **Ajouter à l'écran d'accueil**). Le flasheur a alors sa propre icône et sa propre fenêtre, et le navigateur garde ses fichiers pour de bon.
4. Vérifiez : passez en mode avion et ouvrez le flasheur depuis son icône. La pastille **Marche hors ligne** montre que tout est enregistré.

> [!TIP]
> Faites-le **avant** de partir, tant que vous avez internet.

### Une fois l'appli installée {#offline-installed}

> [!NOTE]
> **C'est voulu, ce n'est pas un bug.** Une fois l'appli installée, l'encadré **Installer** sous le choix du firmware n'apparaît plus : le navigateur ne propose d'installer qu'une appli qui ne l'est pas encore. La pastille **Marche hors ligne** en haut de la page montre que tout est en place.

- L'appli et l'adresse habituelle du site **partagent les mêmes fichiers enregistrés**. Ouvert depuis son icône ou dans un onglet normal, le flasheur marche sans réseau dans les deux cas, et les deux se mettent à jour en même temps.
- Avec internet, un onglet du navigateur affiche tout de suite la dernière version du site ; l'appli aussi.
- Chrome peut proposer **Ouvrir dans l'application** (une icône dans la barre d'adresse sur ordinateur, ou une entrée du menu **⋮** sous Android). Les deux choix conviennent.
- Pour retrouver l'encadré **Installer**, désinstallez l'appli (sous Android : appui long sur son icône, puis **Désinstaller** ; sur ordinateur : ouvrez l'appli, menu **⋮**, **Désinstaller**).

### Mises à jour {#offline-updates}

Chaque fois que vous ouvrez le flasheur avec internet, il récupère discrètement la dernière version et le dernier firmware, tout ensemble, puis les utilise dès l'ouverture suivante. L'ancienne version est gardée jusque-là : une mise à jour ne vous laisse jamais sans flasheur qui marche.

Si le réseau est lent à l'ouverture, le flasheur démarre tout de suite sur la copie enregistrée et télécharge la nouvelle version pendant ce temps. Une petite pastille **Mise à jour prête · Recharger** apparaît alors en haut : cliquez dessus pour utiliser la nouvelle version (elle n'est jamais proposée pendant une installation). Sinon, la nouvelle version sera utilisée à l'ouverture suivante.

### Kit hors ligne : un fichier sur une clé USB {#offline-kit}

Pour un ordinateur qui n'a jamais vu le flasheur, ou qui ne va jamais sur internet : le **kit hors ligne** est le flasheur complet dans **un seul fichier HTML** (environ 2 Mo), avec les deux firmwares actuels de l'auteur dedans (sans modification, avec son accord). Copiez-le sur une clé USB, puis **double-cliquez** dessus sur n'importe quel ordinateur équipé de **Chrome, Edge, Chromium ou Opera**. Pas d'installation, pas de réseau, rien n'est envoyé nulle part.

1. Téléchargez [ats-mini-berndt-flasher-offline.html](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest/download/ats-mini-berndt-flasher-offline.html) (aussi listé avec son SHA-256 sur la [page des versions](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest)).
2. Facultatif mais prudent : vérifiez que le fichier est intact. La commande affiche un SHA-256 qui doit être identique à celui du fichier `.sha256` de la version.

::: os
```powershell windows
Get-FileHash .\ats-mini-berndt-flasher-offline.html -Algorithm SHA256
```
```zsh macos
shasum -a 256 ats-mini-berndt-flasher-offline.html
```
```fish linux
sha256sum ats-mini-berndt-flasher-offline.html
```
```bash linux
sha256sum ats-mini-berndt-flasher-offline.html
```
:::

3. Ouvrez-le dans Chrome ou Edge (clic droit, **Ouvrir avec**, si un autre navigateur s'ouvre par défaut), puis flashez comme d'habitude.

> [!NOTE]
> Le kit est reconstruit automatiquement à chaque nouveau firmware et à chaque évolution du flasheur. Il ne se met pas à jour tout seul : retéléchargez-le de temps en temps. Les liens vers la documentation et le livre d'or ouvrent le site, ils ont donc besoin d'internet.

### Bon à savoir {#offline-limits}

- Le **livre d'or** et le **compteur d'installations** ont besoin d'internet. Hors ligne, le lien du livre d'or vous ramène au flasheur, et l'installation n'est simplement pas comptée.
- Effacer les données du navigateur pour ce site supprime les fichiers enregistrés. Un flasheur installé est protégé du nettoyage automatique.
- Un fichier que vous choisissez vous-même (**Utiliser mon propre fichier**) marche aussi hors ligne : de toute façon, il ne quitte jamais votre appareil.
- Firefox, Safari et l'iPhone ne peuvent pas flasher la radio, avec ou sans internet (voir [Navigateurs et ordinateurs](#browsers)).
- Le kit et l'appli Android contiennent le firmware du jour où ils ont été construits : prenez la dernière version avant de partir.

## Livre d'or {#guestbook}

Le [livre d'or](../../guestbook/?lang=fr) permet de laisser quelques mots gentils à H. J. Berndt à propos de son firmware. **Il n'est pas question d'argent** : ni don, ni paiement, juste un merci. Il peut ouvrir la page quand il veut et lire tous les messages publiés.

On y accède par le bouton **Show some love** de l'écran « Terminé ! » après une installation, par la barre du haut et par le bas de chaque page. Indiquez un prénom ou un pseudo, si vous le souhaitez votre pays et votre radio, puis votre message (600 caractères au maximum).

### Ce qui est publié {#guestbook-rules}

Chaque message est **relu par une personne avant d'apparaître**. Avant cela, le site refuse automatiquement les messages qui contiennent :

- des grossièretés ou des insultes, en anglais, en français ou en allemand ;
- des menaces, des appels à la violence ou au suicide, des slogans haineux ;
- des liens (`http://…`, `www.…`), la forme habituelle du spam dans les livres d'or.

Quand un message est refusé, le formulaire dit pourquoi et rien n'est enregistré : vous pouvez le reformuler. Un message qui passe les vérifications attend la validation ; le modérateur peut encore le refuser.

> [!TIP]
> Les filtres automatiques ne sont jamais parfaits. Si un message tout à fait gentil est refusé, reformulez le mot qui ressemble à une grossièreté dans une autre langue, ou écrivez en anglais.

### Ce qui est conservé {#guestbook-data}

- **Uniquement ce que vous écrivez** (prénom ou pseudo, pays si vous l'avez choisi, radio, message), la langue de la page, ainsi que la date et l'heure d'envoi. Seul le jour est affiché publiquement.
- **Pas de compte, pas d'adresse e-mail, pas de cookie.** Rien ne vous est demandé qui permette de vous identifier, en dehors de ce que vous choisissez d'écrire.
- **Anti-spam sans pistage.** La page résout un petit calcul en arrière-plan ([ALTCHA](https://altcha.org), hébergé par le site : aucun service tiers, aucun cookie). Pour limiter chaque connexion à 3 messages par jour, le site garde une **empreinte chiffrée de votre adresse IP pour la journée en cours seulement**, jamais l'adresse elle-même ; ces empreintes sont effacées au bout de deux jours au plus.
- Les alertes du modérateur (si elles sont activées) transmettent le nom et le début d'un message en attente à son téléphone via le service ntfy, ou à sa boîte mail via Brevo.
- Un message refusé est **supprimé**, pas archivé. Pour faire retirer un message publié, ouvrez une [issue sur GitHub](https://github.com/Pierre747/ats-mini-berndt-web-flasher/issues) ou demandez au modérateur.

### Modération (propriétaire du site) {#guestbook-moderation}

Les messages se valident sur la page de modération, `/guestbook/admin/` (sans lien depuis le site, non indexée). Elle demande un secret qui n'existe que dans les réglages du site sur Netlify ; tant qu'il n'est pas défini, rien ne peut être validé et la page de modération l'indique.

**1. Créez un long secret aléatoire** (64 caractères) sur votre ordinateur :

::: os
```powershell windows
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })
```
```zsh macos
openssl rand -hex 32
```
```fish linux
openssl rand -hex 32
```
```bash linux
openssl rand -hex 32
```
:::

**2. Ajoutez-le sur Netlify.** Ouvrez le site sur [app.netlify.com](https://app.netlify.com), puis **Site configuration › Environment variables › Add a variable › Add a single variable** :

- Key : `GUESTBOOK_ADMIN_TOKEN`
- Value : le secret de l'étape 1. Cochez **Contains secret values** et gardez la portée **Functions**.

**3. Redéployez**, pour que les fonctions voient la nouvelle variable : **Deploys › Trigger deploy › Deploy site**.

**4. Modérez.** Ouvrez `/guestbook/admin/`, collez le secret et connectez-vous. La page liste les messages **en attente de relecture**, avec une remarque quand un message cite un site web ou est écrit en majuscules. **Publier** le montre à tout le monde, **Refuser** le supprime, **Retirer** enlève un message déjà publié. Le secret reste uniquement dans cet onglet du navigateur, jusqu'à la déconnexion ou la fermeture.

> [!WARNING]
> Gardez le secret pour vous. Quiconque le possède peut publier ou supprimer des messages. S'il a fuité, créez-en un nouveau et remplacez la variable sur Netlify (puis redéployez).

### Alertes pour le modérateur {#guestbook-alerts}

Le site peut vous prévenir quand des messages attendent d'être relus, **au plus toutes les 15 minutes** et seulement s'il y a du nouveau : une notification sur votre téléphone, un e-mail, ou les deux. Chaque message en attente n'est annoncé qu'une fois. L'alerte montre le nom et le début de chaque message (pas encore public) et ouvre la page de modération quand on la touche.

**Sur votre téléphone (recommandé), avec [ntfy](https://ntfy.sh)**, une application de notifications libre et gratuite, sans compte :

1. Installez **ntfy** ([Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy), [F-Droid](https://f-droid.org/packages/io.heckel.ntfy/) ou [iPhone](https://apps.apple.com/app/ntfy/id1625396347)).
2. Créez un long nom de sujet aléatoire ; il sert de mot de passe, car quiconque le connaît peut lire les alertes :

::: os
```powershell windows
$b = New-Object byte[] 12; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); "livre-dor-" + (-join ($b | ForEach-Object { $_.ToString('x2') }))
```
```zsh macos
echo "livre-dor-$(openssl rand -hex 12)"
```
```fish linux
echo "livre-dor-"(openssl rand -hex 12)
```
```bash linux
echo "livre-dor-$(openssl rand -hex 12)"
```
:::

3. Dans l'application, touchez **+ (Subscribe to topic)** et collez ce nom (serveur : `ntfy.sh`).
4. Sur Netlify, ajoutez la variable `GUESTBOOK_NTFY_TOPIC` avec le même nom (marquée comme secrète), puis redéployez. Pour utiliser votre propre serveur ntfy, définissez aussi `GUESTBOOK_NTFY_SERVER` (par exemple `https://ntfy.example.org`).
5. Testez : envoyez un message dans le livre d'or, puis attendez jusqu'à 15 minutes, ou ouvrez **Logs & metrics › Functions › guestbook-notify** sur Netlify et utilisez **Run now**.

**Par e-mail (facultatif)**, via Brevo (voir [l'e-mail hebdomadaire](#guestbook-digest) pour le compte et la clé) : définissez `GUESTBOOK_NOTIFY_TO` avec votre adresse, qui doit être un expéditeur vérifié dans Brevo, ainsi que `BREVO_API_KEY`.

### E-mail hebdomadaire à l'auteur (facultatif) {#guestbook-digest}

Le site peut envoyer à l'auteur **un e-mail par semaine** (le dimanche, 17 h UTC) avec tous les messages publiés depuis l'e-mail précédent : chacun tel qu'il a été écrit, avec une traduction allemande s'il est dans une autre langue, dans une mise en page « carte postale » chaleureuse. Une semaine sans nouveau message n'envoie rien, et un message n'est jamais envoyé deux fois. **C'est désactivé** tant que ce n'est pas configuré, et seulement avec l'accord de l'auteur.

L'envoi passe par l'API d'e-mails transactionnels de [Brevo](https://www.brevo.com) (offre gratuite : 300 e-mails par jour). Définissez ces variables sur Netlify comme le secret ci-dessus, puis redéployez :

| Variable | Valeur |
|---|---|
| `GUESTBOOK_DIGEST_ENABLED` | `true` (toute autre valeur le désactive) |
| `GUESTBOOK_DIGEST_TO` | l'adresse de l'auteur |
| `GUESTBOOK_DIGEST_FROM` | une adresse d'expéditeur vérifiée dans Brevo (**Senders, domains & dedicated IPs › Senders**) ; les réponses y arrivent |
| `BREVO_API_KEY` | une clé d'API Brevo (**SMTP & API › API keys**), marquée comme secrète |
| `DEEPL_API_KEY` | facultatif : une clé [DeepL API Free](https://www.deepl.com/pro-api) (500 000 caractères par mois), marquée comme secrète. Les messages qui ne sont pas en allemand reçoivent alors une traduction allemande sous l'original. Sans elle, ou si DeepL échoue, seuls les originaux sont envoyés |

Les adresses ne sont que dans les réglages de Netlify, jamais dans le dépôt. Pour tester, ouvrez **Logs & metrics › Functions › guestbook-digest** et utilisez **Run now** : le journal indique combien de messages sont partis.

## Sûr par conception {#safe-by-design}

- **Seulement la bonne puce.** À la connexion, le flasheur lit la puce et refuse tout ce qui n'est pas un **ESP32-S3** avec au moins **4 Mo** de flash.
- **Seulement le bon fichier, au bon endroit.** Il n'installe qu'une **image fusionnée**, et uniquement à l'adresse **0x0** (voir [Ce qui se passe pendant l'installation](#what-happens)).
- **Chaque fichier vérifié.** Taille et SHA-256 sont comparées à un catalogue relu, et la structure de l'image est inspectée (voir [Les vérifications expliquées](#file-checks)). Chaque écriture est relue et vérifiée par **MD5**.
- **Rien sans vous.** Rien n'est écrit sans votre confirmation explicite. L'effacement complet n'a lieu que si vous demandez une [installation propre](#standard-vs-clean).
- **Rien de personnel ne quitte votre appareil.** Pas de pistage, pas de cookies, pas de scripts tiers (voir [Confidentialité et sécurité](#privacy)).

## Confidentialité et sécurité {#privacy}

- **Rien de personnel n'est envoyé.** Archives, firmware, sauvegardes et journaux restent dans votre navigateur et sur votre ordinateur ou téléphone.
- L'[appli Android](#android-app) n'a **aucune permission internet** : c'est Android lui-même qui la garde hors ligne. Elle n'a ni compteur ni pistage.
- La page n'a **ni statistiques, ni cookies, ni scripts tiers, ni polices externes**. Votre langue, votre thème et, après une installation vérifiée, la version installée (pour la [pastille de nouvelle version](#notifications)) sont stockés uniquement dans votre navigateur (localStorage, jamais envoyés).
- Une **Content Security Policy** stricte n'autorise que le code de la page elle-même et interdit son intégration dans un cadre.
::: if hosted
- Le firmware est récupéré **sur ce site uniquement** (une copie non modifiée du fichier de l'auteur) et n'est accepté que si sa taille et son SHA-256 correspondent au catalogue. Aucun proxy vers un autre site n'est utilisé.
- **Compteur d'installations.** Une fois l'installation écrite **et vérifiée par MD5**, la page envoie à ce site une seule requête anonyme qui contient uniquement le **SHA-256 de l'image du firmware** (une valeur publique, identique pour tout le monde). Rien sur vous ni sur votre radio : pas d'adresse MAC, pas de cookie, pas d'identifiant. Le site garde un seul total (plus un total par variante), sans adresse IP ni date par installation. Le nombre affiché est indicatif : il compte des installations vérifiées, pas des personnes. Au début de l'écriture, la page demande aussi une fois le total au compteur (une lecture qui n'envoie rien), uniquement pour qu'il réponde vite à la fin.
::: endif
::: if user-supplied
- Le flasheur ne télécharge jamais de firmware de lui-même et n'utilise aucun proxy pour joindre le site de l'auteur.
::: endif
- Chaque écriture est confirmée par vous, faite à une adresse fixe et vérifiée par MD5.
- **Livre d'or.** Seul ce que vous choisissez d'écrire est conservé, avec la date ; pas de compte, pas d'e-mail, pas de cookie, et un anti-spam sans aucun service tiers. Détails dans [Ce qui est conservé](#guestbook-data).

## Fonctionnement {#how-it-works}

Le flasheur est une page web statique écrite en TypeScript. Il utilise [esptool-js](https://github.com/espressif/esptool-js), le portage JavaScript d'esptool par Espressif, pour dialoguer avec le bootloader ROM de l'ESP32-S3 via Web Serial (sous Android : via WebUSB, grâce à un petit adaptateur maison pour le port série USB de la puce ; dans l'[appli Android](#android-app) : via un petit pont Java vers l'API USB hôte d'Android), et [fflate](https://github.com/101arrowz/fflate) pour ouvrir les ZIP dans le navigateur.
::: if hosted

Les archives de l'auteur ne sont pas stockées dans le dépôt Git du projet : la construction du site les télécharge depuis ses liens et ne les déploie que si leur taille et leur SHA-256 correspondent au catalogue. Une petite fonction serveur (une Netlify Function qui garde un seul nombre dans Netlify Blobs) tient le compteur anonyme d'installations, et quatre autres font tourner le [livre d'or](#guestbook) (messages, modération, alertes du modérateur, e-mail hebdomadaire facultatif). Ce sont les seules parties qui ne sont pas statiques.
::: endif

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

Chaque jour, un workflow GitHub (`.github/workflows/watch-upstream.yml`) lit la page de l'auteur, suit le lien de téléchargement après chaque ancre (`#download`, `#downloadble`) et télécharge les archives **en mémoire** pour comparer leur SHA-256 au catalogue. Une nouvelle archive passe les mêmes vérifications que dans votre navigateur (limites du ZIP, image fusionnée ESP32-S3, bootloader, table des partitions, application). Si elle les réussit, le workflow l'ajoute au catalogue comme **en attente de validation** et ouvre une **pull request** : rien ne change sur le site tant qu'un mainteneur ne l'a pas relue et fusionnée, idéalement après un test depuis l'aperçu de la pull request. Quand l'auteur a remplacé un fichier sur place, l'ancienne entrée est marquée comme plus diffusée. Tout imprévu (page modifiée, fichier absent, vérifications échouées) ouvre plutôt une issue. Les fichiers de l'auteur ne sont jamais stockés dans le dépôt, mis en cache ni joints nulle part.

Une fois fusionnée, un second workflow (`.github/workflows/firmware-releases.yml`) publie une Release GitHub avec les notes, le flux Atom est reconstruit avec le site, et les visiteurs habituels voient la pastille : voir [Être prévenu des nouvelles versions](#notifications).

La branche `main` est protégée : tout changement passe par une pull request et exige que la vérification `test` (de `.github/workflows/tests.yml`) réussisse. Une pull request ouverte par un workflow ne lance pas les autres workflows, donc le veilleur lance lui-même les tests sur sa branche juste après avoir ouvert la pull request. Si une ancienne proposition affiche encore « Expected — Waiting for status to be reported », ouvrez **Actions > tests > Run workflow** et choisissez sa branche `upstream/firmware-…`.

## Pour les développeurs {#developers}

Le flasheur est un projet Vite + TypeScript. Il vous faut [Node.js](https://nodejs.org) 22.12 ou plus récent et Git. Les commandes sont les mêmes sur tous les systèmes ; seul le terminal change.

::: os
```powershell windows
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # tests unitaires et d'interface
npm run build        # site statique dans dist/
```
```zsh macos
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # tests unitaires et d'interface
npm run build        # site statique dans dist/
```
```fish linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # tests unitaires et d'interface
npm run build        # site statique dans dist/
```
```bash linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # tests unitaires et d'interface
npm run build        # site statique dans dist/
```
:::

- `firmware/catalog.json` est la source unique de vérité pour les versions et leurs empreintes. Le flux Atom (`npm run feed`), les Releases GitHub (`scripts/publish-releases.mjs --dry-run` les affiche) et la vérification quotidienne de la page de l'auteur (`npm run watch-upstream`, qui modifie le catalogue en local) en découlent.
- `npm run build` lance aussi `npm run firmware`, qui télécharge les archives de l'auteur dans `public/firmware/` (ignoré par Git) et ne les garde que si leur taille et leur SHA-256 correspondent au catalogue. Pour ne pas les télécharger (comme en CI), définissez `FETCH_FIRMWARE=skip`.
- Sources de cette documentation : `docs/DOCUMENTATION.md` et `docs/DOCUMENTATION.fr.md`, rendues par `scripts/build-docs.mjs`.
- Les animations du README sont des SVG générés par `scripts/readme-art/gen.py` (voir le fichier pour l'utilisation).
- `main` est protégée par un ruleset : pas de push direct, pas de force push, pas de suppression ; les changements arrivent par pull request une fois la vérification `test` au vert. Le workflow de release (releases, kit hors ligne, appli Android signée) tourne sur main après une fusion et ne crée que des tags et des releases, que cette règle ne couvre pas ; la compilation de l'appli Android sur les pull requests (`android.yml`, job `build`) n'est pas une vérification obligatoire car elle ne tourne que si l'appli ou le flasheur change.
- `npm run kit` construit le [kit hors ligne](#offline-kit) dans `dist-kit/` et `npm run apk` l'[appli Android](#android-app) dans `dist-apk/` (`android/` : une WebView plus un petit pont USB en Java, sans aucune dépendance en dehors d'Android).
- Voir [CONTRIBUTING.md](https://github.com/Pierre747/ats-mini-berndt-web-flasher/blob/main/CONTRIBUTING.md) et [SECURITY.md](https://github.com/Pierre747/ats-mini-berndt-web-flasher/blob/main/SECURITY.md).

### Appli Android : la reconstruire soi-même et la vérifier {#apk-build}

L'appli Android est construite de façon **reproductible** : le même code source donne la même appli, octet pour octet. Vous n'avez donc pas à faire confiance au fichier publié : reconstruisez-le et comparez. Il vous faut [Node.js](https://nodejs.org) 22.12 ou plus récent, Git, le **JDK 17** et le **SDK Android** (`ANDROID_HOME` défini, par exemple par Android Studio). La construction télécharge une version fixe de Gradle et vérifie son SHA-256. Elle télécharge aussi les deux fichiers de firmware de l'auteur et les vérifie avec le catalogue, exactement comme la construction officielle.

::: os
```powershell windows
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # « Built from commit » dans ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk\ats-mini-berndt-flasher.apk (non signé)
npm run apk:compare -- $HOME\Downloads\ats-mini-berndt-flasher.apk dist-apk\ats-mini-berndt-flasher.apk
```
```zsh macos
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # « Built from commit » dans ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (non signé)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
```fish linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # « Built from commit » dans ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (non signé)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
```bash linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # « Built from commit » dans ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (non signé)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
:::

La comparaison ouvre les deux applis et compare chaque fichier qu'elles contiennent. Elle ignore seulement la signature, impossible à reproduire sans la clé privée du projet. **Contenu identique** veut dire que l'appli publiée a été construite à partir de ce code source et de rien d'autre. Chaque pull request construit aussi l'appli deux fois en CI et vérifie que les deux constructions sont identiques.

### Clé de signature de l'appli Android (mainteneur) {#apk-signing}

L'appli est signée avec une clé que seul le mainteneur possède. Elle n'apparaît jamais dans le dépôt ni dans aucun journal : GitHub la garde sous forme de secrets chiffrés et ne la donne qu'au workflow de publication sur `main`. Tant que les secrets manquent, aucune appli n'est publiée. Pour la créer, une seule fois, avec **keytool** (fourni avec le JDK) :

::: os
```powershell windows
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # notez la ligne SHA256
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ats-flasher-release.jks")) | Set-Clipboard
```
```zsh macos
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # notez la ligne SHA256
base64 -i ats-flasher-release.jks | pbcopy
```
```fish linux
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # notez la ligne SHA256
base64 -w0 ats-flasher-release.jks | wl-copy     # ou : | xclip -selection clipboard
```
```bash linux
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # notez la ligne SHA256
base64 -w0 ats-flasher-release.jks | wl-copy     # ou : | xclip -selection clipboard
```
:::

Ensuite, sur GitHub : **Settings**, **Secrets and variables**, **Actions**, **New repository secret**, quatre fois :

| Nom | Valeur |
| --- | --- |
| `ATS_KEYSTORE_BASE64` | le texte copié par la dernière commande |
| `ATS_KEYSTORE_PASSWORD` | le mot de passe choisi dans `keytool` |
| `ATS_KEY_ALIAS` | `ats-flasher` |
| `ATS_KEY_PASSWORD` | le même mot de passe (une clé PKCS12 n'en a qu'un) |

> [!WARNING]
> Gardez `ats-flasher-release.jks` et son mot de passe à deux endroits sûrs (un gestionnaire de mots de passe et une copie hors ligne). Si la clé est perdue, les applis installées ne peuvent plus être mises à jour : tout le monde devrait désinstaller puis réinstaller. Ne la commitez jamais, ne l'envoyez à personne. Le SHA-256 du certificat est public : il est écrit dans `ats-mini-berndt-flasher.apk.txt` à chaque version pour que chacun puisse le vérifier.

## FAQ {#faq}

**Est-ce le flasheur officiel ?**
Non. C'est un outil indépendant. Les questions sur le firmware vont à l'auteur ; celles sur le flasheur vont sur [le GitHub du projet](https://github.com/Pierre747/ats-mini-berndt-web-flasher).

::: if hosted
**D'où vient le firmware ?**
Des compilations de l'auteur, copiées **sans modification** avec son accord. Le flasheur n'accepte le fichier que si sa taille et son SHA-256 correspondent au catalogue, qui reprend les valeurs du téléchargement d'origine de l'auteur. Vous pouvez toujours passer par **Utiliser mon propre fichier** avec un ZIP pris sur la page de l'auteur.

**Quel est ce numéro sur l'écran de réussite ?**
Le nombre d'installations faites avec ce flasheur qui ont été écrites **et vérifiées**. Il est anonyme (voir [Confidentialité](#privacy)) et n'apparaît qu'après une installation réussie.
::: endif
::: if user-supplied
**Pourquoi dois-je télécharger le firmware moi-même ?**
L'auteur n'a pas donné l'autorisation de redistribuer ses fichiers, ce projet ne les héberge donc pas. Le bouton Télécharger pointe vers le fichier de l'auteur, et vous le déposez dans le flasheur. Si l'auteur est d'accord un jour, le flasheur est prêt à récupérer lui-même une copie vérifiée.
::: endif

**Puis-je revenir au firmware d'origine ?**
Oui, avec votre [sauvegarde](#restore). Sans sauvegarde, il vous faut le fichier d'origine fourni par le fabricant.

**Vais-je perdre mes listes de stations ?**
Les réglages et mémoires en NVS sont réinitialisés à chaque installation. Les fichiers du disque USB de la radio sont normalement conservés par une installation standard. [Exportez vos mémoires](#export-memories) par précaution, puis [remettez-les](#import-memories) après l'installation.

**La version Bluetooth a-t-elle le spectre audio, le SSTV ou le WeFAX ?**
Non. Elle n'a pas d'I2S, donc aucun des trois, même avec le mod micro. Choisissez la version sans Bluetooth si vous en avez besoin. Voir [Variantes](#variants).

**Puis-je mettre la version Bluetooth sur mon V4 ?**
Oui. Un premier test sur le V4 du mainteneur fonctionne (Bluetooth actif), mais elle n'est pas encore validée. [À lire avant](#ble-on-v4).

**Dois-je créer `ble` et `noserial` moi-même pour la version Bluetooth ?**
Non : le flasheur les ajoute sur le disque USB de la radio juste après l'installation, et l'écran de réussite le confirme. Seulement s'il n'a pas pu (par exemple après une installation propre), il vous invite à [les créer à la main](#ble-files).

**Pourquoi le flasheur ne demande-t-il pas quelle radio j'ai ?**
Sur le conseil de l'auteur : son firmware fonctionne sur tous ces appareils et ne demande aucune distinction de taille de flash, alors que beaucoup de gens ne savent pas quelle version ils ont achetée. Le flasheur vérifie lui-même la puce et la flash à la connexion. Voir [Faut-il connaître le modèle de sa radio ?](#identify-your-radio).

**Est-ce que ça marche sur téléphone ?**
Oui sous Android, dans Chrome, avec un adaptateur USB-C OTG : voir [Flasher depuis un téléphone Android](#android). Il marche aussi [sans internet](#offline), il existe une [appli Android](#android-app) avec le firmware à l'intérieur et sans permission internet, et la [méthode de l'auteur avec deux applications](#android-apps) est une autre possibilité. Un iPhone ne peut pas flasher la radio.

## Pour aller plus loin {#further-reading}

Cette page traite de l'installation du firmware. Pour l'**utiliser** (menus, molette, scans, décodeurs, fichiers, commandes série, liaison TinySA) :

- [Journal de développement de H. J. Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html) : la page de l'auteur, la référence (en allemand).
- [Wellenplan : ATS Mini avec le firmware de H. J. Berndt](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/) : un guide communautaire détaillé en anglais, construit à partir du journal de l'auteur, avec une [liste de vérifications à faire sur votre propre radio](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/check-on-your-radio). Plusieurs parties de cette page en viennent : les conditions d'export, les fichiers d'import, la vérification de la version, les révisions V4 et le test à 1 kHz, les messages de réparation du disque.
- [1c3d : guide détaillé du firmware de Berndt sur l'ATS Mini V4](https://1c3d.com/howtos/hjberndt-firmware-ats-mini-v4-indepth-guide) (en anglais).
- Peter Neufeld : [WeFax et SSTV pour la MiniRadio V1 à V4b](https://peterneufeld.wordpress.com/2026/06/08/wefax-sstv-for-ats-miniradio-v1-to-v4b/) et [le mod micro I2S sur un V4](https://peterneufeld.wordpress.com/2026/07/15/miniradio-v4-i2s-mic-mod/) (en anglais).

Ces sites sont indépendants de ce flasheur et entre eux.

## Crédits et licences {#credits}

- **Firmware** : H. J. Berndt, tous droits réservés. Servi sans modification par ce site avec son accord (décembre 2026, révocable) ; jamais stocké dans le dépôt GitHub du projet. [Page d'origine](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html).
- **Flasheur** : Sam & Pierrot, licence MIT. La licence MIT ne s'applique pas au firmware.
- **Bibliothèques** : [esptool-js](https://github.com/espressif/esptool-js) (Apache-2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), icônes [Lucide](https://lucide.dev) (ISC), [SparkMD5](https://github.com/satazor/js-spark-md5) (WTFPL ou MIT), [pako](https://github.com/nodeca/pako) (MIT et Zlib), [markdown-it](https://github.com/markdown-it/markdown-it) pour cette page (MIT), [@netlify/blobs](https://github.com/netlify/primitives) pour le compteur d'installations et le livre d'or (MIT), [altcha-lib](https://github.com/altcha-org/altcha-lib) pour la vérification anti-spam du livre d'or (MIT), [obscenity](https://github.com/jo3-l/obscenity) (MIT) et la [List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) (CC BY 4.0, listes française et allemande, quelques mots courants retirés) pour sa modération automatique.
- **Remerciements** : aux auteurs de la communauté dont le travail a aidé à compléter cette documentation : [Wellenplan](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/) de Valentin Vieriu, le [guide 1c3d](https://1c3d.com/howtos/hjberndt-firmware-ats-mini-v4-indepth-guide) et [Peter Neufeld](https://peterneufeld.wordpress.com/) (révisions V4, micro I2S). Voir [Pour aller plus loin](#further-reading).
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
| Mode disque | Allumer la radio en tenant la molette enfoncée : elle présente alors ses fichiers à l'ordinateur comme un disque USB ([comment](#usb-drive)). |
| Backlight, SoftMute, Freeze | Deux numéros de menu qui choisissent aussi une fonction, et l'appui long (environ 3,5 s) qui la lance, par exemple un [export](#export-memories). |
| Web Serial | La fonction du navigateur qui permet à une page de dialoguer avec un appareil série après votre accord. |
| WebUSB | La fonction du navigateur qui permet à une page de dialoguer avec un appareil USB après votre accord ; utilisée par le flasheur sous Android. |
| MD5 / SHA-256 | Empreintes d'un fichier, utilisées pour vérifier que rien n'a changé. |
| esptool | L'outil officiel d'Espressif pour flasher en ligne de commande. |
| BLE | Bluetooth Low Energy. |
