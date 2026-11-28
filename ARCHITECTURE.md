# Architecture proposée

Architecture cible du MVP : front React et adaptateur MCP/x402 en TypeScript, service wallet et signataire en Rust, journal SQLite. Argent compile le covenant expérimental en SilverScript. Le premier essai de paiement doit valider la liaison entre le client x402 et le signataire Rust. [Schéma d’ensemble](README.md#architecture-cible) · [SDK Kaspa x402](https://kaspa-x402.org/)

| Composant | Responsabilité |
|---|---|
| Agent dans le chat | Choisir si une information vaut un achat et exploiter le contenu livré |
| Interface humaine du wallet | Associer le client, approuver ou révoquer un mandat, consulter son bilan |
| Serveur MCP | Résoudre la session authentifiée vers ses droits et exposer les outils du mandat |
| Wallet et signataire local | Contrôler le devis et les sorties, réserver fonds et frais, signer, diffuser, rapprocher |
| Journal SQLite | Conserver mandat, devis, tentative, TXID, livraison et résultat réutilisable |
| Marchand | Annoncer un prix et une destination via x402, servir le résultat après paiement |

## Budget et transactions

Un KAS vaut 100 000 000 sompis. Calculer en entiers et sérialiser les montants en chaînes décimales. Réserver prix et frais autorisés dans une transaction atomique avant signature. Contrôler le débit final lors de la construction de la transaction. Le change revient au wallet et reste distinct du coût marchand. Coordonner les UTXO réservés entre missions utilisant les mêmes fonds.

Invariant par mission racine : budget initial = disponibles parent et enfants + achats réservés + règlements et frais consommés + montants restitués hors de la mission. Une délégation déplace du disponible. Une clôture ne libère que le disponible rapproché.

Conserver l’identifiant de commande et les données de reprise avant la diffusion. Si la réponse réseau se perd, reprendre la même tentative et rapprocher le TXID. Distinguer règlement accepté et réponse marchande reçue. Le reçu contient le réseau, le TXID, la sortie, le prix, les frais et le statut du livrable.

## Niveau des garanties

Le MVP vise une politique appliquée par le wallet local. Pour annoncer une garantie sur chaîne, démontrer un transfert autorisé et le rejet d’une dépense interdite par le script, y compris la continuité des restrictions sur la monnaie rendue. Tester sa compatibilité avec le paiement x402 retenu. [État d’un covenant Kaspa](https://docs.kaspa.org/programmability/covenant-state)
