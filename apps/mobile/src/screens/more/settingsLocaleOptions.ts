import { SUPPORTED_LOCALES } from '@podverse/helpers/locales';

export const SETTINGS_LOCALE_OPTIONS = SUPPORTED_LOCALES;

export type SettingsLocaleOption = (typeof SETTINGS_LOCALE_OPTIONS)[number];
