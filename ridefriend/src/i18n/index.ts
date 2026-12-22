import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { detectMarket, setMarket as setStoredMarket } from './detector';
import { MarketCode } from '@types/index';

import { createResources, NAMESPACES } from './resources';

/**
 * Initialize i18next for translation management
 */
export async function initI18n(): Promise<void> {
  try {
    // Detect market to get proper locale
    const market = await detectMarket();
    const localeMap: Record<string, string> = {
      ao: 'pt-AO',
      mz: 'pt-MZ',
      br: 'pt-BR',
      cv: 'pt-CV',
      pt: 'pt-PT',
      ng: 'en-NG',
    };
    const detectedLocale = localeMap[market] || 'pt-AO';

    await i18next
      .use(initReactI18next)
      .init({
        resources: createResources(),
        fallbackLng: 'pt-AO',
        defaultNS: 'common',
        ns: [...NAMESPACES], // cópia: o i18next altera esta lista
        lng: detectedLocale,
        interpolation: {
          escapeValue: false, // React already escapes values
        },
        react: {
          useSuspense: false,
          // Redesenha os ecrãs quando chegam textos editados pelo admin.
          bindI18nStore: 'added',
        },
      });
  } catch (error) {
    console.error('initI18n error:', error);
    // Still initialize with fallback
    await i18next
      .use(initReactI18next)
      .init({
        resources: createResources(),
        fallbackLng: 'pt-AO',
        defaultNS: 'common',
        ns: [...NAMESPACES], // cópia: o i18next altera esta lista
        lng: 'pt-AO',
        interpolation: {
          escapeValue: false,
        },
        react: {
          useSuspense: false,
          // Redesenha os ecrãs quando chegam textos editados pelo admin.
          bindI18nStore: 'added',
        },
      });
  }
}

/**
 * Change language and market
 */
export async function changeLanguage(locale: string, market: MarketCode): Promise<void> {
  try {
    await setStoredMarket(market);
    await i18next.changeLanguage(locale);
  } catch (error) {
    console.error('changeLanguage error:', error);
    throw error;
  }
}

export { detectMarket, setStoredMarket as setMarket } from './detector';
export default i18next;
