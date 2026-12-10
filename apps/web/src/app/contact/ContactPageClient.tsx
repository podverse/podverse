'use client';

import { useTranslations } from 'next-intl';

import { getSafeLinkHref } from '@podverse/helpers';
import {
  DescribedLink,
  Divider,
  FormStack,
  MainColumnStack,
  MainHeader,
  MainSidebarLayout,
} from '@podverse/ui';

import { Link } from '../../components/Link/Link';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { contactEmailLinks } from '../../constants/contact';
import { SOCIALS } from '../../constants/socials';
import { useConfig } from '../../contexts/Config';

import styles from '../../styles/app/contact/Contact.module.scss';

function httpSocialHref(raw: string): string | null {
  const safe = getSafeLinkHref(raw);
  if (safe === undefined || (!safe.startsWith('http://') && !safe.startsWith('https://'))) {
    return null;
  }
  return safe;
}

export const ContactPageClient = () => {
  const tContact = useTranslations('contact');
  const tSocials = useTranslations('socials');
  const config = useConfig();
  const emailLinks = contactEmailLinks(config.public.contact.email, config.public.brand.name);
  const discordHref = httpSocialHref(SOCIALS.DISCORD);
  const matrixHref = httpSocialHref(SOCIALS.MATRIX);

  return (
    <>
      <MainHeader title={tContact('contact')} />
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack>
            <section className={`${styles.section} ${styles.email}`}>
              <h2>{tContact('email')}</h2>
              <ul>
                <li>
                  <Link href={emailLinks.BUG_REPORT} fullPageLoad>
                    {tContact('report_bug')}
                  </Link>
                </li>
                <li>
                  <Link href={emailLinks.FEATURE_REQUEST} fullPageLoad>
                    {tContact('feature_request')}
                  </Link>
                </li>
                <li>
                  <Link href={emailLinks.PODCAST_REQUEST} fullPageLoad>
                    {tContact('podcast_request')}
                  </Link>
                </li>
                <li>
                  <Link href={emailLinks.CONTENT_ISSUE} fullPageLoad>
                    {tContact('report_content_issue')}
                  </Link>
                </li>
                <li>
                  <Link href={emailLinks.GENERAL} fullPageLoad>
                    {tContact('general')}
                  </Link>
                </li>
              </ul>
            </section>
            {discordHref !== null || matrixHref !== null ? (
              <>
                <Divider className={styles.divider} />
                <section className={`${styles.section} ${styles.chat}`}>
                  <FormStack>
                    <h2>{tContact('live_chat')}</h2>
                    {discordHref !== null ? (
                      <DescribedLink
                        description={tContact('discord_description')}
                        href={discordHref}
                        rel="noopener noreferrer"
                        target="_blank"
                        title={tSocials('discord')}
                      />
                    ) : null}
                    {matrixHref !== null ? (
                      <DescribedLink
                        description={tContact('matrix_description')}
                        href={matrixHref}
                        rel="noopener noreferrer"
                        target="_blank"
                        title={tSocials('matrix')}
                      />
                    ) : null}
                  </FormStack>
                </section>
              </>
            ) : null}
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    </>
  );
};
