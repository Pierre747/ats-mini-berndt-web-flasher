# Documentation technique — ATS Mini Berndt Web Flasher

> Version française. [English version](DOCUMENTATION.md).
> Ce flasheur est un outil **non officiel**. Le firmware est l'œuvre de H. J. Berndt ; ce projet ne le distribue pas.

## Je veux…

- [Installer le firmware avec le flasheur Web](#installer-avec-le-flasheur-web)
- [Sauvegarder toute la mémoire de ma radio avant de commencer](#sauvegarde-et-restauration-cachyos--arch-linux-fish)
- [Restaurer ma sauvegarde](#restaurer-la-sauvegarde)
- [Régler les permissions du port série sous Linux](#permissions-du-port-série-sous-linux)
- [Savoir quelle variante convient à ma radio](#variantes-et-compatibilité-matérielle)
- [Récupérer une radio qui ne démarre plus](#récupération)

---

## Installer avec le flasheur Web

1. Ouvrez le flasheur dans **Chrome, Chromium, Edge ou Opera** sur ordinateur (Web Serial requis).
2. **Étape 1** : choisissez votre radio (V1, V3, V4 ou autre). L'USB ne permet pas de détecter la révision.
3. **Étape 2** : choisissez la variante. Sur un **ATS Mini V4, seule la variante sans Bluetooth est proposée**.
4. **Étape 3** : téléchargez l'archive sur le [site de Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html#download), puis déposez-la dans le flasheur. Elle est ouverte localement, rien n'est envoyé.
5. Le flasheur vérifie l'archive (chemins, taille), le binaire (bootloader, table de partitions, application, sommes de contrôle, SHA-256) et compare son SHA-256 au catalogue.
6. **Étape 4** : branchez la radio puis **allumez-la** (une radio éteinte n'est pas détectée), cliquez sur **Connecter** et choisissez le port. Le flasheur vérifie qu'il s'agit d'un **ESP32-S3** avec au moins **4 Mo** de flash.
7. Cliquez sur **Installer le firmware**, cochez la confirmation, puis **Installer maintenant**.
8. L'écriture se fait **uniquement à 0x0**, puis le contenu écrit est **vérifié par MD5**.
9. Éteignez puis rallumez la radio.

> [!WARNING]
> L'image de Berndt contient la zone **NVS** (0x9000–0xDFFF) remplie de 0xFF. Toute installation, même sans effacement, **réinitialise les réglages et les mémoires**. Les fichiers du lecteur USB de la radio (partition FAT à 0x290000) sont hors de l'image et sont normalement conservés. Exportez vos mémoires avant : caractère `4` en série, ou Backlight 51 + appui long « Freeze » (`memo.txt`), et réglages avec Backlight 54 (`settings.txt`).

### Installation standard ou installation propre

| | Standard (par défaut) | Installation propre (option avancée) |
|---|---|---|
| Effacement préalable | non | **toute la flash** |
| Réglages (NVS) | réinitialisés (contenus dans l'image) | réinitialisés |
| Fichiers du lecteur USB | normalement conservés | **supprimés** |
| Quand l'utiliser | toujours en premier | seulement si le firmware se comporte bizarrement ensuite |

L'installation propre demande une seconde confirmation explicite.

---

## Sauvegarde et restauration (CachyOS / Arch Linux, fish)

> [!IMPORTANT]
> Faites cette sauvegarde **avant le premier test**. Elle contient votre firmware actuel, vos réglages et vos fichiers. Elle reste sur votre ordinateur : **ne l'envoyez jamais sur GitHub ou un serveur**.

Ces commandes ne font que **lire** la mémoire, sauf la section « Restaurer ». Elles sont écrites pour le shell **fish**.

### 1. Installer esptool (version épinglée, isolée)

```fish
sudo pacman -S --needed python-pipx
pipx install esptool==5.7.0
pipx ensurepath   # puis ouvrez un nouveau terminal si esptool n'est pas trouvé
esptool version   # doit afficher 5.7.0
```

### 2. Permissions du port série

```fish
ls -l /dev/ttyACM*            # le groupe doit être « uucp »
groups | string match -q -r '\buucp\b'; or sudo usermod -aG uucp $USER
# si la commande usermod a été exécutée : fermez la session puis reconnectez-vous
```

### 3. Identifier le port

Branchez la radio avec un câble **de données**, allumez-la, puis :

```fish
ls -l /dev/serial/by-id/      # cherchez « Espressif » / « USB_JTAG_serial_debug_unit »
set -gx ATS_PORT /dev/ttyACM0 # adaptez si nécessaire
```

### 4. Identifier le microcontrôleur et la capacité réelle de la flash

```fish
esptool --chip esp32s3 --port $ATS_PORT flash-id
```

Relevez dans la sortie : `Chip type: ESP32-S3`, les `Features`, l'adresse `MAC` et surtout **`Detected flash size`** (par exemple 4MB, 8MB ou 16MB). Ne supposez pas que tous les appareils ont la même capacité.

### 5. Sauvegarder toute la mémoire

```fish
set -gx ATS_BACKUP_DIR ~/Téléchargements/ats-mini-backups
mkdir -p $ATS_BACKUP_DIR
set -gx ATS_BACKUP $ATS_BACKUP_DIR/ats-mini-v4-full-(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port $ATS_PORT read-flash 0 ALL $ATS_BACKUP
```

`ALL` lit toute la capacité détectée. Comptez plusieurs minutes.

### 6. Vérifier la sauvegarde

```fish
# taille : doit être exactement la capacité détectée (4MB = 4194304, 8MB = 8388608, 16MB = 16777216)
stat -c %s $ATS_BACKUP

# empreinte SHA-256, enregistrée à côté du fichier
sha256sum $ATS_BACKUP | tee $ATS_BACKUP.sha256

# comparaison avec le contenu réel de la radio (lecture seule, MD5 calculé par la puce)
esptool --chip esp32s3 --port $ATS_PORT verify-flash 0 $ATS_BACKUP

# contrôle de cohérence : le début doit être un bootloader ESP32-S3 valide
esptool --chip esp32s3 image-info $ATS_BACKUP
```

`verify-flash` doit se terminer par `Verification successful`. Copiez ensuite le fichier `.bin` et son `.sha256` sur un second support (disque externe).

### Restaurer la sauvegarde

> [!CAUTION]
> Cette commande **réécrit toute la mémoire** de la radio. N'utilisez que **votre propre** sauvegarde, faite sur **cette** radio.

```fish
sha256sum -c $ATS_BACKUP.sha256          # doit afficher « OK »
esptool --chip esp32s3 --port $ATS_PORT write-flash --flash-size keep 0 $ATS_BACKUP
```

`write-flash` vérifie automatiquement l'écriture (« Hash of data verified »). Éteignez puis rallumez la radio. La restauration remet aussi les réglages et les fichiers tels qu'ils étaient au moment de la sauvegarde.

### Sauvegarde depuis le navigateur

Le flasheur contient une sauvegarde Web **expérimentale** (Options avancées). Elle n'a **pas encore été validée sur du matériel** : utilisez la procédure ci-dessus en attendant.

---

## Permissions du port série sous Linux

- La radio apparaît comme `/dev/ttyACM0` (USB natif de l'ESP32-S3, identifiant `303a:1001`).
- Sous Arch Linux et CachyOS, ce périphérique appartient au groupe **`uucp`**. Ajoutez-y votre utilisateur, puis reconnectez-vous.
- **N'utilisez pas** `chmod 666` ni de règle udev `MODE="0666"` : cela donnerait l'accès au port à tous les utilisateurs et services.
- Fermez tout terminal série (CoolTerm, Arduino IDE, `screen`) avant de connecter le flasheur.
- Ouvrir le port avec DTR/RTS actifs peut redémarrer la radio ; c'est normal pendant le flashage.

## Navigateurs

| Navigateur | Web Serial |
|---|---|
| Chrome, Chromium, Edge, Opera (bureau, version 89+) | oui |
| Firefox, Safari, navigateurs iOS | non |

La page doit être servie en HTTPS (ou `localhost`).

---

## Variantes et compatibilité matérielle

| | Sans Bluetooth (recommandée) | Avec Bluetooth (expérimentale) |
|---|---|---|
| Archive / binaire | `targetTinySA.zip` / `targetRemoteNoBLE.bin` | `targetBLEtest.zip` / `targetBLEtest.bin` |
| CW, RTTY, spectre audio, USB série, TinySA | oui | oui |
| SSTV, WeFAX | oui, **avec la modification micro I2S** | non |
| Contrôle Bluetooth LE | non | oui |
| RAM libre | normale | très faible, instabilité possible |

| Matériel | Sans Bluetooth | Avec Bluetooth |
|---|---|---|
| ATS Mini V1 | testée par l'auteur | testée par l'auteur |
| ATS Mini V3 (dont AMNVOLT V3) | testée par l'auteur | testée par l'auteur |
| ATS Mini V4 | fonctionne selon un utilisateur, pas encore validée | **non proposée** |
| Autre / inconnue | non testée | non proposée |

Berndt indique n'avoir jamais eu de V4 et ne rien pouvoir affirmer à son sujet. La détection d'un ESP32-S3 ne garantit pas la compatibilité avec toutes les révisions matérielles.

Voir le [journal des tests matériels](hardware-tests.md) pour les résultats réels (premier essai : ATS Mini V4, ESP32-S3 rév. v0.2, flash 16 Mo, PSRAM 8 Mo).

**Modification I2S** (SSTV/WeFAX) : micro INMP441 relié aux GPIO 12/13/14, 3,3 V et GND, décrite par l'auteur sur V1. Les lignes non blindées peuvent perturber la réception quand un décodeur I2S est actif.

### Structure des images (vérifiée)

| Plage | Contenu |
|---|---|
| 0x0000 | bootloader ESP32-S3 (DIO, 80 MHz, en-tête 4 Mo) |
| 0x8000 | table de partitions |
| 0x9000 | nvs (20 Kio) — **écrasée par l'image** |
| 0xE000 | otadata (8 Kio) — **écrasée par l'image** |
| 0x10000 | app0 (1280 Kio) — application |
| 0x150000 | app1 (1280 Kio) |
| 0x290000 | ffat (1408 Kio) — lecteur USB de la radio |
| 0x3F0000 | coredump (64 Kio) |

Ces fichiers sont des **images fusionnées** : elles s'installent à **0x0**. Les écrire à 0x10000 rendrait la radio non démarrable ; le flasheur refuse toute autre adresse et refuse les images d'application seule.

---

## Récupération

La ROM de démarrage de l'ESP32-S3 ne peut pas être écrasée : une radio qui ne démarre plus après une installation interrompue peut normalement être reprogrammée.

1. Débranchez puis rebranchez la radio, rallumez-la et relancez l'installation.
2. Si elle n'est pas détectée : si votre carte possède des boutons **BOOT** et **RESET** (boîtier à ouvrir), maintenez BOOT puis appuyez sur RESET (ou branchez l'USB) pour forcer le mode téléchargement.
3. Restaurez votre sauvegarde ([voir plus haut](#restaurer-la-sauvegarde)).
4. Si le lecteur USB de la radio se comporte mal, Berndt recommande de le formater depuis le PC (les fichiers sont perdus, le firmware reste).

---

## Surveillance des mises à jour et politique de validation

Une tâche automatique vérifie chaque jour la page de Berndt. Chaque version passe par trois états :

1. **Detected** : un nouveau lien ou une nouvelle empreinte a été repéré.
2. **Pending validation** : l'archive a passé les contrôles automatiques et attend un test matériel.
3. **Validated** : testée manuellement sur du matériel réel.

Seules les versions **Validated** peuvent devenir la version recommandée. Les deux variantes sont suivies indépendamment. Si la page devient inaccessible, les données déjà validées ne sont jamais supprimées.

## Crédits et licence

- Firmware : **H. J. Berndt**, tous droits réservés. [Page originale](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html).
- Code du flasheur : licence MIT, qui ne s'applique pas au firmware.
- Bibliothèques : [esptool-js](https://github.com/espressif/esptool-js) (Apache-2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), [Lucide](https://lucide.dev) (ISC), [SparkMD5](https://github.com/satazor/js-spark-md5) (WTFPL ou MIT), [pako](https://github.com/nodeca/pako) (MIT et Zlib).

Made with passion by Sam & Pierrot.
