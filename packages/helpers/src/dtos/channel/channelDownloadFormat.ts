/**
 * One progressive download format a channel offers. The fields mirror the enclosure attributes
 * the parser accepts that distinguish a downloadable file, plus the derived media type and file
 * extension. This is an open listing, not a fixed enum of format names.
 */
export interface DTOChannelDownloadFormat {
  media_type: 'audio' | 'video';
  mime_type: string | null;
  file_extension: string | null;
  bitrate: number | null;
  height: number | null;
  title: string | null;
}
