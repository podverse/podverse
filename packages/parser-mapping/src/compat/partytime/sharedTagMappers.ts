import { DATABASE_CONSTANTS } from '@podverse/helpers';
import { isValidHttpUrl } from '@podverse/helpers-validation';

import type { Phase4PodcastImage } from '../../types/partytime.js';

type PodcastLicense = {
  identifier?: string | null;
  url?: string | null;
};

type PodcastLocation = {
  geo?: string | null;
  osm?: string | null;
  name?: string | null;
};

type PodcastPerson = {
  name?: string | null;
  role?: string | null;
  group?: string | null;
  img?: string | null;
  href?: string | null;
};

type PodcastTxt = {
  purpose?: string | null;
  value: string;
};

export function compatLicenseDto(license: PodcastLicense | null | undefined) {
  if (!license?.identifier) {
    return null;
  }

  return {
    identifier: license.identifier.slice(0, DATABASE_CONSTANTS.varchar_normal),
    url:
      (isValidHttpUrl(license.url) && license.url?.slice(0, DATABASE_CONSTANTS.varchar_url)) ||
      null,
  };
}

export function compatLocationDto(location: PodcastLocation | null | undefined) {
  if (!location?.geo && !location?.osm) {
    return null;
  }

  return {
    geo: location?.geo?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null,
    osm: location?.osm?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null,
    name: location?.name?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null,
  };
}

export function compatPersonDtos(people: PodcastPerson[] | undefined) {
  const dtos = [];

  if (Array.isArray(people)) {
    for (const p of people) {
      if (p.name) {
        dtos.push({
          name: p.name.slice(0, DATABASE_CONSTANTS.varchar_normal),
          role: p.role?.toLowerCase()?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null,
          person_group:
            p.group?.toLowerCase()?.slice(0, DATABASE_CONSTANTS.varchar_normal) || 'cast',
          img: (isValidHttpUrl(p.img) && p.img?.slice(0, DATABASE_CONSTANTS.varchar_url)) || null,
          href:
            (isValidHttpUrl(p.href) && p.href?.slice(0, DATABASE_CONSTANTS.varchar_url)) || null,
        });
      }
    }
  }

  return dtos;
}

export function compatTxtDtos(txts: PodcastTxt[] | undefined) {
  const dtos = [];

  if (txts?.length) {
    for (const txt of txts) {
      dtos.push({
        purpose: txt.purpose?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null,
        value: txt.value.slice(0, DATABASE_CONSTANTS.varchar_long),
      });
    }
  }

  return dtos;
}

export function compatPodcastImageWidthDtos(
  images: Phase4PodcastImage[] | undefined
): { url: string; image_width_size: number | null }[] {
  const dtos: { url: string; image_width_size: number | null }[] = [];

  function hasWidth(image: Phase4PodcastImage['parsed']): image is { url: string; width: number } {
    return (image as { width: number }).width !== undefined;
  }

  if (Array.isArray(images)) {
    for (const image of images) {
      if (image.parsed.url && hasWidth(image.parsed)) {
        dtos.push({
          url: image.parsed.url.slice(0, DATABASE_CONSTANTS.varchar_url),
          image_width_size: image.parsed.width,
        });
      }
    }
  }

  return dtos;
}
