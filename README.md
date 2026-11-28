# KaspaTurbo

Un wallet KAS pour les agents de code. Une personne autorise un budget pour une mission. Son assistant peut acheter une ressource x402 dans ces limites, puis rendre le résultat avec le prix, les frais réseau et la preuve du règlement.

**Disponible aujourd’hui.** La CLI Rust crée un wallet chiffré sur Kaspa Testnet-10 (TN10) et le rouvre pour afficher son adresse de réception. Les commandes `create` et `address` fonctionnent sans saisie interactive. Le prochain jalon est un achat x402 de bout en bout sur TN10. Le serveur MCP et l’interface figurent dans le parcours cible ci-dessous. [Compiler et tester le wallet](DEMARRAGE.md#wallet-rust-tn10-sans-saisie-interactive)

## Parcours utilisateur

> « Cherche la dernière annonce officielle de ce concurrent. Dis-moi quelle phrase de notre campagne devrait changer. Tu as 10 KAS au total, dont 3 au maximum pour la recherche. »

![Parcours d’une mission : connecter le wallet, autoriser le budget, examiner le devis et suivre le résultat.](docs/diagrams/parcours.svg)

**Une connexion par client, une autorisation par mission.** Pour démarrer dans le chat, l’utilisateur enregistre une fois l’adaptateur MCP local. L’assistant peut alors demander une création même si aucun wallet n’existe. Il reçoit un lien vers la fiche privée préremplie, puis l’adresse publique lorsque l’humain a confirmé. La session propriétaire protège le mot de passe et la sauvegarde. Depuis le front, l’utilisateur peut associer son assistant après la création.

**Budget du chercheur.** Allouer 3 sur 10 réserve cette part au chercheur et laisse 7 au parent, avant frais éventuels. Un achat consomme le prix et les frais réels. L’enfant garde des droits limités à sa mission ; à sa clôture, le reliquat rapproché redevient disponible au parent. L’écran distingue les fonds alloués des fonds effectivement dépensés.

## Architecture cible

![Architecture cible : le wallet Rust contrôle et signe les dépenses. Le client x402 échange avec le marchand.](docs/diagrams/architecture.svg)

**Au moment de payer.** Le client x402 lit le devis et le soumet au service Rust avec l’identité de session et un identifiant d’achat stable. Rust vérifie le mandat, la route, le réseau, le bénéficiaire et le débit final. Il réserve le budget et les UTXO avant de signer. Le client x402 présente la preuve au marchand selon le profil `exact`. Rust rapproche la transaction avec le nœud ; le client x402 signale séparément la réception du résultat. Si le réseau coupe, la réservation reste liée à la tentative jusqu’au rapprochement. [SDK x402 exact](https://kaspa-x402.org/docs/integration/)

### Stack et responsabilités

| Brique | Choix proposé | Responsabilité |
|---|---|---|
| Interface propriétaire | TypeScript, React, Vite | Créer ou associer un wallet, recevoir des fonds, autoriser ou arrêter une mission et suivre chaque agent. |
| Intégration agent | TypeScript, Node.js, SDK MCP, transport stdio | Exposer les demandes de création, le statut, les devis et les achats à Codex ou Claude. Transmettre l’identité authentifiée du mandat. |
| Achat HTTP | TypeScript, client Kaspa x402 | Lire le challenge 402, obtenir la preuve du signataire Rust, rejouer la requête et livrer les sources au chat. |
| Backend local | Rust, Wallet API de Rusty Kaspa v2.1.0, RPC Kaspa | Créer et rouvrir le wallet via la bibliothèque, estimer les frais, réserver, signer et vérifier l’acceptation. Un seul service fait autorité sur le budget. |
| Persistance | SQLite et stockage chiffré du SDK | SQLite conserve les états de mission et les reçus. Le stockage wallet protège les clés. |
| Covenant à éprouver sur TN10 | Argent compilé en SilverScript, transactions construites en Rust | Tester qu’un enfant ne peut payer qu’une destination autorisée et que la restriction suit le reliquat. La vérification d’une route derrière un même destinataire reste applicative. |

La frontière TypeScript/Rust proposée est une API locale authentifiée. Le SDK x402 devra être relié à un fournisseur de signature Rust qui conserve les clés. Cette intégration et la compatibilité du covenant avec le même achat restent à valider. [Wallet API Kaspa](https://docs.kaspa.org/integrate/wallet) · [Starter Argent](https://github.com/argent-lang/argent-template)

### Réseaux de démonstration

| Parcours | Preuve à montrer |
|---|---|
| **Veille marketing · mainnet** | Le routeur a proposé **0,50 KAS**, hors frais, pour une recherche Parallel. Il encaisse les KAS et annonce régler le service sur Base. Pour démontrer un achat, obtenir un TXID et les résultats livrés, puis montrer quelle phrase du brief change. Seul le devis a été vérifié. |
| **Démo avec les jetons du hackathon · TN10** | Vérifier le refus du devis Parallel mainnet pour un mandat TN10. Pour aller jusqu’à la livraison sur TN10, acheter un résumé de retours bêta auprès de la route de test, puis afficher son propre TXID et sa réponse. |

[Route Parallel via Kaspa·402](https://kaspa-402-outbound.kaspadev.workers.dev/exact?target=parallel) · [Statut x402 de Parallel](https://parallelmpp.dev/api/x402/status) · [Service de résumé TN10](https://www.kaspa-402.org/get-started)

## Travailler dans ce dépôt

| Question | Point d’entrée |
|---|---|
| Que doit faire le premier prototype ? | [Parcours produit et périmètre](PRODUIT.md) |
| Quelles règles suivre pour contribuer ? | [AGENTS.md](AGENTS.md) |
| Qui détient la clé et qui tient les comptes ? | [Architecture et invariants](ARCHITECTURE.md) |
| Que peuvent appeler les assistants ? | [Contrats MCP proposés](API_CONTRACTS.md) |
| Par quoi commencer et comment vérifier le résultat ? | [Plan de réalisation](IMPLEMENTATION_PLAN.md) et [démarrage TN10](DEMARRAGE.md) |
| Comment présenter le résultat au jury ? | [Scénario de démo](DEMO.md) |

KaspaTurbo opère côté acheteur. Un marchand x402 existant peut servir la démo. [KaspaConnector](https://github.com/adrienrouland-cmyk/KaspaConnector) est le dépôt compagnon pour exposer une API côté vendeur.
