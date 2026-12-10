import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { CopyMarkdown } from '../../components/content/CopyMarkdown';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { SectionHeading } from '../../components/section/SectionHeading';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { getMobileConfig } from '../../config';
import type { MobileSocialLinkKey } from '../../config/socialLinks';
import { useManagedCopy } from '../../hooks/useManagedCopy';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

function socialLabelKey(key: MobileSocialLinkKey): string {
  switch (key) {
    case 'github':
      return 'socials.github';
    case 'discord':
      return 'socials.discord';
    case 'mastodon':
      return 'socials.mastodon';
    case 'x':
      return 'socials.x';
    case 'matrix':
      return 'socials.matrix';
    default: {
      const unexpected: never = key;
      throw new Error(`Unknown social link: ${String(unexpected)}`);
    }
  }
}

export function MoreAboutScreen() {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const { errorKey, isLoading, markdown, retry } = useManagedCopy({ slug: 'about' });
  const socialLinks = getMobileConfig().socialLinks;
  const styles = useMemo(
    () =>
      StyleSheet.create({
        link: {
          ...typography.body,
          color: tokens.text.link,
          textDecorationLine: 'underline',
        },
        links: {
          gap: tokens.spacing.sm,
          marginTop: tokens.spacing.md,
        },
        socials: {
          marginTop: tokens.spacing.xl,
        },
      }),
    [tokens]
  );

  const openSocial = useCallback((url: string) => {
    void Linking.openURL(url).catch((error: unknown) => {
      console.warn('[MoreAboutScreen] Could not open social link', url, error);
    });
  }, []);

  const showCopy = !isLoading && errorKey === null && markdown !== null;

  return (
    <MobileScreenContainer scrollEnabled={!isLoading} testID="more-about-screen">
      {isLoading ? <LoadingSection testID="more-about-loading" /> : null}
      {!isLoading && (errorKey !== null || markdown === null) ? (
        <RetryableError
          errorKey={errorKey ?? 'errors.generic'}
          onRetry={retry}
          testID="more-about-error"
        />
      ) : null}
      {showCopy ? <CopyMarkdown markdown={markdown} surface="mobile" /> : null}
      {showCopy ? (
        <View style={styles.socials}>
          <SectionHeading testID="more-about-socials-heading">
            {t('socials.find_us')}
          </SectionHeading>
          <View style={styles.links}>
            {socialLinks.map((link) => (
              <Text
                accessibilityRole="link"
                key={link.key}
                onPress={() => {
                  openSocial(link.url);
                }}
                style={styles.link}
                testID={`more-about-social-${link.key}`}
              >
                {t(socialLabelKey(link.key))}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
    </MobileScreenContainer>
  );
}
