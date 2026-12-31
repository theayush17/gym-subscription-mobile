// Centralized Eco Gym branding constants (logo colors: #853A96 Violet -> #B5796C Coral -> #E6B942 Gold on #09090D)
export const APP_BRANDING = {
  name: 'Eco Gym',
  tagline: 'Train Pure • Rise Strong',
  // Require static PNG asset bundled with the app
  customLogoSource: require('../../assets/images/eco-gym-logo.png') as number,
} as const;
