import { useCallback } from 'react';
import { Linking, Text, View } from 'react-native';

import type { CopyMarkdownInlineSpan } from '@podverse/helpers';
import { getSafeLinkHref, parseCopyMarkdown } from '@podverse/helpers';

import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

type CopyMarkdownProps = {
  markdown: string;
  surface?: 'web' | 'mobile';
  variant?: 'legal';
};

function InlineSpans({
  spans,
  color,
  onOpenLink,
}: {
  spans: CopyMarkdownInlineSpan[];
  color: string;
  onOpenLink: (href: string) => void;
}) {
  return (
    <>
      {spans.map((span, spanIndex) => {
        if (span.type === 'link') {
          const href = getSafeLinkHref(span.href);
          if (href === undefined) {
            return (
              <Text key={`span-${spanIndex}`} style={{ color }}>
                {span.text}
              </Text>
            );
          }
          return (
            <Text
              accessibilityRole="link"
              key={`span-${spanIndex}`}
              onPress={() => {
                onOpenLink(href);
              }}
              style={{ color, textDecorationLine: 'underline' }}
            >
              {span.text}
            </Text>
          );
        }
        if (span.type === 'strong') {
          return (
            <Text key={`span-${spanIndex}`} style={{ color, fontWeight: '700' }}>
              {span.text}
            </Text>
          );
        }
        return (
          <Text key={`span-${spanIndex}`} style={{ color }}>
            {span.text}
          </Text>
        );
      })}
    </>
  );
}

export function CopyMarkdown({ markdown, surface, variant }: CopyMarkdownProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const blocks = parseCopyMarkdown(markdown, surface !== undefined ? { surface } : {});
  const textColor = themeStyles.textPrimary.color;

  const openLink = useCallback(async (href: string) => {
    try {
      await Linking.openURL(href);
    } catch (error) {
      console.warn('[CopyMarkdown] Could not open link', href, error);
    }
  }, []);

  return (
    <View>
      {blocks.map((block, blockIndex) => {
        if (block.type === 'heading') {
          const headingType =
            variant === 'legal'
              ? typography.subheading
              : block.level > 1
                ? typography.heading
                : typography.title;
          return (
            <Text
              accessibilityRole="header"
              key={`heading-${blockIndex}`}
              style={{
                ...headingType,
                color: textColor,
                marginBottom: tokens.spacing.md,
                marginTop: blockIndex === 0 ? 0 : tokens.spacing.xl,
              }}
            >
              {block.text}
            </Text>
          );
        }
        if (block.type === 'list') {
          return (
            <View key={`list-${blockIndex}`} style={{ marginBottom: tokens.spacing.lg }}>
              {block.items.map((item, itemIndex) => (
                <Text
                  key={`item-${blockIndex}-${itemIndex}`}
                  style={{
                    ...typography.prose,
                    color: textColor,
                    marginBottom: tokens.spacing.xs,
                  }}
                >
                  {'• '}
                  <InlineSpans color={textColor} onOpenLink={openLink} spans={item} />
                </Text>
              ))}
            </View>
          );
        }
        if (block.type === 'image') {
          return null;
        }
        if (block.type === 'described_link') {
          return (
            <View key={`described-link-${blockIndex}`} style={{ marginBottom: tokens.spacing.lg }}>
              <Text style={{ ...typography.prose, color: textColor, fontWeight: '700' }}>
                {block.title}
              </Text>
              <Text style={{ ...typography.prose, color: textColor }}>{block.description}</Text>
            </View>
          );
        }
        return (
          <Text
            key={`paragraph-${blockIndex}`}
            style={{
              ...typography.prose,
              color: textColor,
              marginBottom: tokens.spacing.lg,
            }}
          >
            <InlineSpans color={textColor} onOpenLink={openLink} spans={block.spans} />
          </Text>
        );
      })}
    </View>
  );
}
