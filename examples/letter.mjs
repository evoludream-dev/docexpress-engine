// Fictional data. No address belongs to a customer.
export const title = "Réservation de la salle des ateliers";
export const template = `
<div class="header-grid">
  <div class="sender"><strong>{{sender}}</strong><br>{{address}}</div>
  <div class="recipient">{{recipient}}</div>
</div>
<p class="place-date place-date-right">Belle-Rive, le {{date}}</p>
<p class="subject"><strong>Objet</strong> — {{subject}}</p>
<p>Madame, Monsieur,</p>
<p>Notre association souhaite organiser un atelier de réparation de vélos le {{event}}. Pourriez-vous nous confirmer la disponibilité de la salle des ateliers de 14 h à 17 h ?</p>
{{{details}}}
{{#reply}}<p>Merci de nous indiquer les modalités de réservation à l’adresse {{reply}}.</p>{{/reply}}
<p>Je vous remercie pour votre aide et vous prie d’agréer, Madame, Monsieur, mes salutations distinguées.</p>
<p class="sign-name">{{signature}}</p>`;

export const values = {
  sender: "Association La Roue Bleue",
  address: "8 passage des Nuages\n00000 Belle-Rive",
  recipient:
    "Maison des associations\nService des réservations\n00000 Belle-Rive",
  date: "2027-03-01",
  subject: title,
  event: "2027-04-10",
  details:
    "Nous prévoyons **douze participants**. Nous aurions besoin du matériel suivant.\n\n- Trois tables de travail\n- Douze chaises",
  reply: "atelier@example.org",
  signature: "Camille Exemple",
};
