// Everything the About page says and shows. Edit this file only.
//
// Photos are free-to-use (CC0) stock pictures from wordpress.org/photos, loaded from the internet.
// They are NOT pictures of your restaurant. To use your own, put the file in client/public/about/
// and write its path here, for example  src: '/about/hall.jpg'
const WP = 'https://pd.w.org/';

export const ABOUT = {
  eyebrow: 'Our story',
  intro: 'Good food, cooked when you order and served at your table.',
  banner: { src: `${WP}2026/10/9836ac78c3421bcd1.59556451-1152x2048.jpeg`, alt: 'A restaurant dining room with warm hanging lamps' },

  story: {
    title: 'Why we cook this way',
    paragraphs: [
      'We believe a meal tastes best when it reaches you hot. That is why our kitchen starts on your dishes after you order them.',
      'Order from your own phone, take your time over the menu, and let our team look after the rest.',
    ],
    image: { src: `${WP}2026/01/712696f7c5fdb0151.21302276-768x1024.jpeg`, alt: 'A dinner table laid for the evening' },
  },

  values: [
    { title: 'Cooked to order', text: 'Your food is prepared after you order, not before.' },
    { title: 'No waiting to be noticed', text: 'Order from your phone as soon as you are ready.' },
    { title: 'Less waste', text: 'We track our stock so that less good food is thrown away.' },
  ],

  galleryTitle: 'A taste of the table',
  gallery: [
    { src: `${WP}2026/12/3376b19588701ddf4.17404580-1536x1152.jpeg`, caption: 'From the tandoor' },
    { src: `${WP}2026/06/8066a3290266c22b4.45827231-768x768.jpg`, caption: 'A full thali' },
    { src: `${WP}2026/12/8966b2e824de88936.31733589-1536x1152.jpeg`, caption: 'Crisp and golden' },
  ],

  stepsTitle: 'How dining here works',
  steps: ['Pick your table', 'Choose your dishes', 'Track your order', 'Pay when you finish'],
};
