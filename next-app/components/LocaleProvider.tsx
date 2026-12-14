'use client';

import { defaultLocale, getTranslation, type Locale, type TranslationKey } from '@/tools/dictionary/i18n';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

// ブラウザに保存する言語設定のキー。
const LOCALE_STORAGE_KEY = 'portfolio-locale';
const LOCALE_CLASS_NAMES = ['locale-ja', 'locale-en'] as const;
const LANGUAGE_SWITCHER_TRIGGER_OFFSET = 12;
const localeListeners = new Set<() => void>();

const subscribeToLocale = (listener: () => void) => {
    localeListeners.add(listener);
    return () => localeListeners.delete(listener);
};

const getLocaleSnapshot = (): Locale => {
    const savedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return savedLocale === 'ja' || savedLocale === 'en' ? savedLocale : defaultLocale;
};

const getServerLocaleSnapshot = () => defaultLocale;

const setLocaleClass = (locale: Locale) => {
    document.documentElement.classList.remove(...LOCALE_CLASS_NAMES);
    document.documentElement.classList.add(`locale-${locale}`);
};

const setDocumentMetadata = (locale: Locale) => {
    document.title = getTranslation(locale, 'site.サイト名');

    const description = getTranslation(locale, 'site.説明');
    const descriptionElement = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    descriptionElement?.setAttribute('content', description);
};

// 子コンポーネントへ渡す言語状態と翻訳関数の型。
type LocaleContextValue = {
    locale: Locale;
    setLocale: (locale: Locale) => void;
    t: <T = string>(key: TranslationKey) => T;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

/**
 * サイト全体で利用する言語状態を提供する。
 * 初回表示は日本語とし、ブラウザに保存された言語があれば復元する。
 */
export const LocaleProvider = ({ children }: { children: React.ReactNode }) => {
    const locale = useSyncExternalStore(subscribeToLocale, getLocaleSnapshot, getServerLocaleSnapshot);

    useEffect(() => {
        // スクリーンリーダーなどにも現在の表示言語を伝える。
        document.documentElement.lang = locale;
        setLocaleClass(locale);
        setDocumentMetadata(locale);
    }, [locale]);

    const updateLocale = useCallback((nextLocale: Locale) => {
        // 次回訪問時にも同じ言語を使えるよう、選択結果を保存する。
        window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
        localeListeners.forEach((listener) => listener());
    }, []);

    // 言語が変わったときだけContextの値を作り直し、利用コンポーネントを再描画する。
    const value = useMemo(
        () => ({
            locale,
            setLocale: updateLocale,
            // 現在の言語を指定して辞書から文言を取得する。
            t: <T = string,>(key: TranslationKey) => getTranslation<T>(locale, key),
        }),
        [locale, updateLocale]
    );

    return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

/**
 * 現在の言語と翻訳関数を取得する。
 * Providerの外側で呼び出した場合は、設定漏れを検知できるよう例外を投げる。
 */
export const useTranslation = () => {
    const context = useContext(LocaleContext);
    if (!context) {
        throw new Error('useTranslation must be used inside LocaleProvider');
    }
    return context;
};

/** 日本語と英語を選択できるセグメント型の言語切り替えUI。 */
export const LanguageSwitcher = () => {
    const { locale, setLocale, t } = useTranslation();
    const [sectionTheme, setSectionTheme] = useState<'profile' | 'works'>('profile');

    useEffect(() => {
        const updateSectionTheme = () => {
            const works = document.getElementById('works');
            const skills = document.getElementById('skills');
            const marker = window.scrollY + LANGUAGE_SWITCHER_TRIGGER_OFFSET;
            const getTop = (element: HTMLElement | null) => (element ? element.getBoundingClientRect().top + window.scrollY : undefined);
            const worksTop = getTop(works);
            const skillsTop = getTop(skills);

            setSectionTheme(
                worksTop !== undefined && marker >= worksTop && (skillsTop === undefined || marker < skillsTop) ? 'works' : 'profile'
            );
        };

        updateSectionTheme();
        window.addEventListener('scroll', updateSectionTheme, { passive: true });
        window.addEventListener('resize', updateSectionTheme);
        return () => {
            window.removeEventListener('scroll', updateSectionTheme);
            window.removeEventListener('resize', updateSectionTheme);
        };
    }, []);

    return (
        <div className={`language-switcher language-switcher--${sectionTheme}`} role="group" aria-label={t('site.言語選択')}>
            <button
                className={`language-switcher__option${locale === 'ja' ? ' is-active' : ''}`}
                type="button"
                onClick={() => setLocale('ja')}
                aria-label={t('site.日本語に切り替える')}
                aria-pressed={locale === 'ja'}
            >
                JA
            </button>
            <button
                className={`language-switcher__option${locale === 'en' ? ' is-active' : ''}`}
                type="button"
                onClick={() => setLocale('en')}
                aria-label={t('site.英語に切り替える')}
                aria-pressed={locale === 'en'}
            >
                EN
            </button>
        </div>
    );
};
