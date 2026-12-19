import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

const DOMAIN_MARK = '\u0000';

type BoostHowThisWorksProps = {
  hasLnaddressRecipient: boolean;
  hasMetaBoost: boolean;
  hasNodeRecipient: boolean;
  metaBoostNodeUrl: string | null;
  termsOfServiceUrl: string | null;
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    body: {
      gap: tokens.spacing.sm,
    },
    link: {
      color: tokens.text.link,
    },
    sentence: {
      ...typography.prose,
      color: themeStyles.textSecondary.color,
    },
  });

const domainFromUrl = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

const openUrl = (url: string): void => {
  void Linking.openURL(url).catch(() => {
    // The sheet stays open when the OS refuses the link.
  });
};

/**
 * Explains whether the name and message travel with MetaBoost or Lightning. MetaBoost terms
 * and the receive-at-domain line sit in this panel, matching the website Boost form.
 */
export function BoostHowThisWorks({
  hasLnaddressRecipient,
  hasMetaBoost,
  hasNodeRecipient,
  metaBoostNodeUrl,
  termsOfServiceUrl,
}: BoostHowThisWorksProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  if (hasMetaBoost) {
    const nodeUrl =
      metaBoostNodeUrl !== null && metaBoostNodeUrl.trim() !== '' ? metaBoostNodeUrl : null;
    const domain = nodeUrl === null ? null : domainFromUrl(nodeUrl);
    const receiveSentence =
      domain === null ? null : t('value.meta_boost.message_receive_plain', { domain: DOMAIN_MARK });
    const receiveParts = receiveSentence === null ? null : receiveSentence.split(DOMAIN_MARK);
    const receiveBefore = receiveParts?.[0];
    const receiveAfter = receiveParts?.[1];
    const termsUrl =
      termsOfServiceUrl !== null && termsOfServiceUrl.trim() !== '' ? termsOfServiceUrl : null;

    return (
      <View style={styles.body} testID="boost-how-this-works">
        <Text style={styles.sentence}>{t('value.boost_messages.how_this_works_metaboost')}</Text>
        {nodeUrl !== null &&
        domain !== null &&
        receiveBefore !== undefined &&
        receiveAfter !== undefined ? (
          <Text style={styles.sentence}>
            {receiveBefore}
            <Text
              accessibilityRole="link"
              onPress={() => {
                openUrl(nodeUrl);
              }}
              style={styles.link}
            >
              {domain}
            </Text>
            {receiveAfter}
          </Text>
        ) : null}
        {termsUrl !== null ? (
          <Pressable
            accessibilityLabel={t('value.meta_boost.terms_message_plain')}
            accessibilityRole="link"
            onPress={() => {
              openUrl(termsUrl);
            }}
            testID="boost-sheet-terms"
          >
            <Text style={styles.link}>{t('value.meta_boost.terms_message_plain')}</Text>
          </Pressable>
        ) : (
          <Text style={styles.sentence} testID="boost-sheet-terms-missing">
            {t('value.meta_boost.no_terms')}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.body} testID="boost-how-this-works">
      {hasNodeRecipient ? (
        <Text style={styles.sentence}>
          {t('value.boost_messages.how_this_works_lightning_node')}
        </Text>
      ) : null}
      {hasLnaddressRecipient ? (
        <Text style={styles.sentence}>
          {t('value.boost_messages.how_this_works_lightning_address')}
        </Text>
      ) : null}
    </View>
  );
}
