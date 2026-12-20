/** Coordonnées publiques (déjà affichées sur le site NM Design) et réglages du formulaire. */
export const site = {
  name: 'NM Agency',
  signature: 'We design. We direct. We create.',
  owner: 'Noah Milsztajn',
  email: 'nm.officestudiodesign@gmail.com',
  phone: '07 67 59 97 70',
  phoneHref: '+33767599770',
  instagram: 'https://www.instagram.com/noah.mlzn_/',
  instagramHandle: '@noah.mlzn_',
  area: 'Côte d’Azur — projets à distance partout ailleurs',
  portfolio: 'https://nmdesignportfolio.netlify.app/',
};

/**
 * Destination du formulaire « Project inquiry ».
 *  - 'netlify'  : Netlify Forms (le site doit être déployé sur Netlify ; les demandes arrivent
 *                 dans l'interface Netlify et par e-mail si la notification est activée).
 *  - 'endpoint' : un service tiers (Formspree, Web3Forms…) : renseigner VITE_FORM_ENDPOINT au build.
 * Dans tous les cas, le site n'affiche « envoyé » que si le serveur a réellement répondu 2xx.
 */
export const form = {
  provider: import.meta.env.VITE_FORM_ENDPOINT ? 'endpoint' : 'netlify',
  endpoint: import.meta.env.VITE_FORM_ENDPOINT || '/',
  name: 'project-inquiry',
};
