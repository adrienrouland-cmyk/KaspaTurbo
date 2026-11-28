# Démarrage et preuves

## Vérification disponible depuis un clone neuf

Une connexion Internet et curl suffisent pour cette lecture publique.

```sh
curl -fsSL --max-time 15 https://api-tn10.kaspa.org/info/blockdag
```

Contrôle effectué le 28 novembre 2026 : le nœud interrogé via l’API a indiqué `networkName=kaspa-testnet-10` et `virtualDaaScore=635369596`. Le score évolue. Cette observation atteste uniquement la réponse de l’API.

## Premier essai de paiement à réaliser

1. Préparer un portefeuille jetable TN10 et l’alimenter en TKAS. Conserver sa clé hors du dépôt. [Procédure testnet](https://www.kaspa-402.org/get-started)
2. Choisir un marchand qui annonce bien TN10. Lire le devis du jour, l’adresse de règlement et le prix. [SDK et exemple de paiement exact](https://kaspa-x402.org/)
3. Vérifier que le solde couvre le prix et les frais et que le mandat autorise la ressource. Faire l’essai via le client compatible retenu par l’équipe.
4. Consigner version du client, commande expurgée, réseau, TXID, index de sortie, prix, frais, statut d’acceptation et contenu ou empreinte de la livraison. Garder une capture datée pour une répétition hors ligne.

**Passation.** Le wallet TN10 est créé et rouvert localement. Le prochain jalon est de constater le dépôt de test, puis de vérifier le règlement et la livraison d’un achat TN10.

## Wallet Rust TN10 sans saisie interactive

Sur macOS ou Linux, utiliser Rust 1.91 ou ultérieur, un compilateur C et OpenSSL pour le test. Sur ce Mac, la toolchain a été installée via Homebrew (rust, protobuf, cmake). Depuis la racine du dépôt, compiler le binaire natif. La Wallet API crée sur disque un compte BIP32 chiffré et dérive son adresse hors ligne. Le réseau est fixé à `testnet-10`. [Wallet API](https://docs.kaspa.org/integrate/wallet)

```sh
cargo build --locked --manifest-path wallet/Cargo.toml
sh wallet/tests/roundtrip.sh
```

Le binaire prend le chemin d’un répertoire wallet et celui d’un fichier privé contenant le mot de passe sur une ligne. Il écrit l’adresse publique sur stdout. Exemple de première création sur macOS pour un nouvel utilisateur, à exécuter dans un shell POSIX :

```sh
umask 077
store_parent="$HOME/Library/Application Support/KaspaTurbo"
secret_parent="$HOME/.config/kaspaturbo"
mkdir -p "$store_parent" "$secret_parent"
# Le mode noclobber protège le fichier de déverrouillage existant.
(set -C && openssl rand -hex 32 > "$secret_parent/tn10.password") &&
  wallet/target/debug/kaspaturbo-wallet create "$store_parent/tn10" "$secret_parent/tn10.password" </dev/null
```

Pour rouvrir le wallet et retrouver son adresse dans un autre processus :

```sh
wallet/target/debug/kaspaturbo-wallet address "$HOME/Library/Application Support/KaspaTurbo/tn10" "$HOME/.config/kaspaturbo/tn10.password" </dev/null
```

Sauvegarder le répertoire wallet et son fichier de déverrouillage dans un stockage privé. Leur possession conjointe permet d’accéder aux fonds de test. Pour l’approvisionnement, communiquer uniquement l’adresse publique sur le réseau TN10.

**Essai du 28 novembre 2026 sur macOS arm64.** Rust 1.100.0, kaspa-wallet-core 2.1.0. La création puis la réouverture dans deux processus, tous deux avec stdin sur `/dev/null`, ont renvoyé la même adresse publique TN10 :

```text
kaspatest:qruyn8hwpt3an8tkfqllz973n0r8xv6dkkrvxvjvr8sfjc4u7s0uxlql2wxjj
```

Le test sur un wallet temporaire a également vérifié le refus d’une seconde création au même emplacement, d’un mauvais mot de passe et d’un fichier de déverrouillage manquant. Le répertoire durable est privé (0700), le wallet et le fichier de déverrouillage sont en 0600. La lecture publique de `/info/blockdag` a indiqué `kaspa-testnet-10` et un score DAA de 635379764. La création et la dérivation d’adresse fonctionnent hors ligne. Aucun transfert réalisé lors de cet essai.
