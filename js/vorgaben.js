// Standardpunkte der Packliste. Alles lässt sich in der App ändern.
export const PACKLISTE = {
  dokumente: ['Dokumente & Geld', ['Ausweis / Reisepass', 'Führerschein', 'Krankenkassenkarte', 'EC- und Kreditkarte', 'Bargeld', 'Buchungsunterlagen']],
  kleidung: ['Kleidung', ['Unterwäsche', 'Socken', 'T-Shirts', 'Hosen', 'Pullover', 'Regenjacke', 'Schlafsachen', 'Badesachen', 'Bequeme Schuhe']],
  bad: ['Bad & Gesundheit', ['Zahnbürste & Zahnpasta', 'Duschgel & Shampoo', 'Deo', 'Sonnencreme', 'Haarbürste', 'Medikamente', 'Pflaster']],
  technik: ['Technik', ['Handy-Ladekabel', 'Powerbank', 'Kopfhörer', 'Kamera', 'Reiseadapter']],
  unterwegs: ['Unterwegs', ['Rucksack', 'Trinkflaschen', 'Snacks', 'Sonnenbrille', 'Regenschirm']],
  auto: ['Schlafen im Auto', ['Matratze / Isomatten', 'Schlafsäcke oder Decken', 'Kissen', 'Verdunkelung für die Fenster', 'Stirnlampe', 'Campingkocher & Gas', 'Geschirr & Besteck', 'Wasserkanister', 'Müllbeutel', 'Klopapier', 'Mückenschutz', 'Warnweste & Verbandskasten']],
};
export function standardPackliste() {
  return Object.fromEntries(Object.entries(PACKLISTE).map(([id, [name, punkte]], i) =>
    [id, { name, pos: i, punkte: Object.fromEntries(punkte.map((text, n) => ['p' + n, { text, pos: n, ok: false }])) }]));
}
