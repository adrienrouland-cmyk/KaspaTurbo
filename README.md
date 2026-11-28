# KaspaTurbo

Un wallet KAS pour les agents de code. Une personne autorise un budget pour une mission. Son assistant peut acheter une ressource x402 dans ces limites, puis rendre le résultat avec le prix, les frais réseau et la preuve du règlement.

**État du dépôt** — cadrage initial du hackathon. Le premier jalon est un achat de bout en bout sur Kaspa Testnet-10 (TN10). Le wallet, le serveur MCP et l’interface restent à implémenter. La commande de lecture réseau est disponible dès maintenant dans [DEMARRAGE.md](DEMARRAGE.md).

## Exemple de mission

> « À partir de ces retours bêta anonymisés, prépare deux phrases pour notre newsletter. Tu peux utiliser le service de résumé autorisé si nécessaire. Budget total de 3 KAS de test, frais compris. »

Le wallet doit présenter à l’humain le réseau, la destination et le plafond. L’assistant travaille à partir de ce mandat. Si le rapport déjà obtenu répond à une deuxième question, il peut le réutiliser. Une dépense doit pouvoir être expliquée à partir de la commande, du reçu et du résultat livré.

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
