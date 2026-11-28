# Plan du hackathon

Les cases décrivent du travail à réaliser. À chaque étape, inscrire dans DEMARRAGE.md la commande de reproduction et le résultat.

| Priorité | Livrable | Test d’acceptation |
|---|---|---|
| [x] P0 | Création et réouverture du wallet TN10 sans stdin | Même adresse dans deux processus distincts. [Preuve et commandes](DEMARRAGE.md#wallet-rust-tn10-sans-saisie-interactive) |
| [ ] P0 | Achat TN10 en ligne de commande auprès d’un service x402 exact | Un devis du bon réseau, un TXID accepté, une sortie au bon destinataire et le contenu livré pour la même commande |
| [ ] P0 | Wallet local et mandat humain à budget borné | Un achat frais inclus passe sous le plafond. Le même devis est refusé avec un budget inférieur. Le refus précède la signature |
| [ ] P0 | Journal transactionnel et reprise | Deux achats concurrents ne dépassent pas le budget. Après interruption et redémarrage, le même identifiant retrouve le TXID et la livraison sans deuxième débit |
| [ ] P0 | Premier client MCP, écran d’approbation et reçu | Depuis un vrai chat, associer le client, autoriser la mission, obtenir le résultat puis arrêter les nouveaux engagements |
| [ ] P0 | Démo rejouable | Réutiliser le rapport, rejouer un refus et distinguer à l’écran dépenses, frais, solde disponible et simulation |
| [ ] P1 | Un sous-mandat | Sur 10 alloués à la racine, déléguer 3, consommer 1,20 frais inclus, refuser une dépense enfant de 2, puis récupérer 1,80 |
| [ ] P1 | Covenant ou deuxième client selon le premier essai | Prouver la restriction sur le réseau ou reproduire la même mission dans le second assistant |

Pour commencer à deux, une personne valide l’achat TN10 pendant que l’autre prépare les tests métier sur devis fictifs. Se rejoindre sur le format du reçu avant de développer les écrans.
