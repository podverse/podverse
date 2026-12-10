import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { ContactEmailText } from '../../components/content/ContactEmailText';
import { Card, ListRow } from '../../components/primitives';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { SectionHeading } from '../../components/section/SectionHeading';
import { getMobileConfig } from '../../config';
import type { MobileSocialLink } from '../../config/socialLinks';
import { settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

function socialLink(
  links: readonly MobileSocialLink[],
  key: 'discord' | 'matrix'
): MobileSocialLink | null {
  return links.find((link) => link.key === key) ?? null;
}

export function MoreContactScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const contactEmail = getMobileConfig().contactEmail;
  const discord = socialLink(getMobileConfig().socialLinks, 'discord');
  const matrix = socialLink(getMobileConfig().socialLinks, 'matrix');
  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          paddingHorizontal: tokens.spacing.lg,
        },
        emailLink: {
          color: tokens.text.link,
          textDecorationLine: 'underline',
        },
        message: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
        },
        stack: {
          gap: settingsCardInnerGap(tokens.spacing),
        },
      }),
    [themeStyles, tokens]
  );

  const openSocial = useCallback((url: string) => {
    void Linking.openURL(url).catch((error: unknown) => {
      console.warn('[MoreContactScreen] Could not open social link', url, error);
    });
  }, []);

  return (
    <MobileScreenContainer testID="more-contact-screen">
      <View style={styles.stack}>
        <ContactEmailText
          email={contactEmail}
          linkStyle={styles.emailLink}
          linkTestID="more-contact-email"
          style={styles.message}
          testID="more-contact-message"
          text={t('contact.reach_us', { email: contactEmail })}
        />
        {discord !== null || matrix !== null ? (
          <SectionHeading testID="more-contact-chat-heading">
            {t('contact.live_chat')}
          </SectionHeading>
        ) : null}
        {discord !== null ? (
          <Card padded={false} style={styles.card}>
            <ListRow
              onPress={() => {
                openSocial(discord.url);
              }}
              subtitle={t('contact.discord_description')}
              subtitleTestID="more-contact-discord-description"
              testID="more-contact-discord"
              title={t('socials.discord')}
            />
          </Card>
        ) : null}
        {matrix !== null ? (
          <Card padded={false} style={styles.card}>
            <ListRow
              onPress={() => {
                openSocial(matrix.url);
              }}
              subtitle={t('contact.matrix_description')}
              subtitleTestID="more-contact-matrix-description"
              testID="more-contact-matrix"
              title={t('socials.matrix')}
            />
          </Card>
        ) : null}
      </View>
    </MobileScreenContainer>
  );
}
