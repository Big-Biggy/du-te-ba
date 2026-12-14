'use strict';
// Cele 12 insigne aprobate (insigne-propunere.md). Pragurile sunt per jucător, pe un joc (sesiune).
const INSIGNE = [
  { id: 'boboc', emoji: '🐣', nume: 'Boboc la Maidan', desc: 'Ai intrat pe maidan. Nu știi încă regulile, dar îți va plăcea.', test: s => s.runde >= 1 },
  { id: 'mim', emoji: '🎭', nume: 'Mim fără rușine', desc: 'Ți-ai pierdut demnitatea la prima rundă. Restul e doar distracție.', test: s => s.perf['MIMEAZĂ'] >= 3 },
  { id: 'picasso', emoji: '🖍️', nume: 'Picasso de bar', desc: 'Nimeni n-a înțeles ce-ai desenat, dar toți au râs. Asta e artă.', test: s => s.perf['DESENEAZĂ'] >= 3 && s.medie != null && s.medie >= 3.5 },
  { id: 'gura', emoji: '📢', nume: 'Gură de aur', desc: 'Vorbești mult, dar măcar prinzi ideea. Pe a altora.', test: s => s.ghiciriExplica >= 5 },
  { id: 'dus', emoji: '🎤', nume: 'Fredonat în duș', desc: 'Nu te-ar lua nici la un karaoke de nuntă, dar piesa se recunoaște.', test: s => s.perf['FREDONEAZĂ'] >= 3 },
  { id: 'prima', emoji: '⚡', nume: 'Prima la Partikipă', desc: 'Degetul tău e mai rapid decât judecata. De obicei și răspunsul e corect.', test: s => s.partikipaPrimul >= 3 },
  { id: 'enciclopedia', emoji: '🧠', nume: 'Enciclopedia Petrecerii', desc: 'Știi prea multe. Nu ne spune de unde.', test: s => s.ghiciri >= 10 },
  { id: 'cringe', emoji: '🔥', nume: 'Regele / Regina Cringe-ului', desc: 'Ai făcut grupul să se strâmbe și să râdă în aceeași secundă. Talent rar.', test: s => s.rundePerformer >= 5 && s.medie != null && s.medie >= 4.5 },
  { id: 'coechipier', emoji: '🤝', nume: 'Coechipier de nădejde', desc: 'Vă înțelegeți din priviri. Sau doar vă cunoașteți prea bine.', test: s => s.ghicitDeCoechipieri >= 5 },
  { id: 'doamne', emoji: '🌶️', nume: 'Doamne, ce-ai zis?!', desc: 'Toți au înghițit în sec. Apoi au aplaudat.', test: s => s.rundeCuToti5 >= 1 },
  { id: 'cartof', emoji: '🥔', nume: 'Cartof Fierbinte', desc: 'Nu a fost frumos, dar a fost memorabil. Revanșa vă așteaptă.', test: (s, opt) => !opt.cartofOprit && s.rundePerformer >= 3 && s.medie != null && s.medie <= 2 },
  { id: 'maidanez', emoji: '🏁', nume: 'Maidanezul Suprem', desc: 'Ai fost pe maidan de la START la FINISH. Merită o bere.', test: s => s.runde >= 10 }
];
module.exports = INSIGNE;
