# Contrats MCP proposés

Interface à implémenter. Le wallet déduit le client et son mandat de la session authentifiée. Une approbation donnée dans la vue humaine lie cette session au budget, à TN10 et aux marchands autorisés.

| Outil | Entrée | Sortie utile |
|---|---|---|
| `wallet_status` | Aucune | Réseau, plafond, disponible, réservé, consommé, état du mandat |
| `quote` | Ressource autorisée et paramètres de la requête | Identifiant du devis, ressource, réseau, destinataire, prix, borne de frais et échéance |
| `purchase` | Identifiant du devis et identifiant stable de l’achat | État du règlement, état de livraison, reçu et référence du résultat |
| `purchase_status` | Identifiant de l’achat | Dernier état rapproché et résultat disponible dans ce mandat |

Exemple fictif de `purchase` après un devis :

```json
{"quoteId":"q-demo-1","purchaseId":"mission-1-resume-1"}
```

Pour 200 000 000 sompis de prix vendeur et 100 000 de frais, le débit est de 200 100 000 sompis. Chaque champ monétaire JSON est une chaîne. Le portefeuille vérifie à la signature le prix, la borne de frais et le destinataire effectifs.

**Reprises.** Même session, même identifiant et même demande renvoient la tentative existante. Le même identifiant avec une demande différente produit un conflit. Un dépassement, un devis expiré ou un destinataire hors mandat produisent un refus avant signature. Une diffusion d’issue inconnue conserve la réservation. Après acceptation, une livraison interrompue donne « payé, livraison en attente ». Le suivi retrouve le résultat sans nouvel achat.

**Extension de délégation.** Une session enfant reçoit une enveloppe et des droits dérivés lors de sa création. Le parent ne peut déléguer que son disponible. Les droits du parent se valident côté wallet à chaque nouvelle délégation.
