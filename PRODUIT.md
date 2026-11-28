# Produit

**Utilisateur.** Une personne travaille dans Codex ou Claude Code et rencontre un service payable en KAS. Elle veut autoriser son assistant à l’utiliser, comprendre exactement ce qui lui a été facturé et conserver la donnée achetée.

## Premier parcours

1. L’humain prépare un wallet local TN10, l’alimente en jetons de test et associe un premier client MCP.
2. L’agent propose une mission. Dans le wallet, l’humain examine le service autorisé, son origine, le destinataire et le budget maximal frais compris, puis valide. L’association seule accorde le droit de proposer une mission.
3. L’agent consulte les résultats déjà disponibles. S’il lui manque une donnée, il demande un devis puis soumet l’achat au wallet. Une mission peut se terminer à zéro dépense.
4. Le wallet réserve le montant, signe dans les limites accordées et suit la transaction et la livraison. L’agent cite la donnée utilisée dans sa réponse.
5. L’humain peut arrêter les nouveaux achats et revoir le détail du solde, des réservations et des dépenses. Les opérations en vol sont rapprochées avant restitution des fonds disponibles.

## Ordre de livraison proposé

D’abord un assistant, un marchand, un achat x402 en mode exact et un refus observable. Ajouter ensuite la délégation à un agent enfant si le premier parcours fonctionne. Une allocation de 3 sur un mandat de 10 laisse 7 au parent. L’enfant hérite d’un sous-ensemble des permissions et peut rendre le reliquat. Le choix du deuxième client MCP et l’usage d’un covenant dépendent des essais du premier parcours.

**Hypothèse à éprouver.** L’autonomie vaut-elle l’effort de financer le wallet ? Rejouer deux missions sur les mêmes retours bêta et observer si l’agent peut fournir deux livrables avec un seul achat. L’intégration marchand, la conversion fiat et la publication sociale relèvent d’autres produits.
