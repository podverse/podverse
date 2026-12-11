import { config } from '@api/config/index.js';
import { PlaylistController } from '@api/controllers/playlist/playlist.js';
import { PlaylistResourceController } from '@api/controllers/playlist/playlistResource.js';
import { PlaylistResourceClipController } from '@api/controllers/playlist/playlistResourceClip.js';
import { PlaylistResourceItemController } from '@api/controllers/playlist/playlistResourceItem.js';
import { PlaylistResourceItemAddByRSSController } from '@api/controllers/playlist/playlistResourceItemAddByRSS.js';
import { PlaylistResourceItemSoundbiteController } from '@api/controllers/playlist/playlistResourceItemSoundbite.js';
import { asyncHandler } from '@api/middleware/asyncHandler.js';
import { Router } from 'express';

const router = Router();
router.use(`${config.api.prefix}${config.api.version}/playlist`, router);

router.get('/private/likes', asyncHandler(PlaylistController.getAllLikesPrivate));
router.post('/private/contains', asyncHandler(PlaylistController.getPrivateContains));
router.post('/private/likes/membership', asyncHandler(PlaylistController.getLikesMembership));
router.post('/private/likes/toggle', asyncHandler(PlaylistController.toggleLike));

router.get('/private/top', asyncHandler(PlaylistController.getManyPrivateTop));
router.get('/private/recent', asyncHandler(PlaylistController.getManyPrivateRecent));
router.get('/private/oldest', asyncHandler(PlaylistController.getManyPrivateOldest));
router.get('/private/az', asyncHandler(PlaylistController.getManyPrivateAZ));

router.get('/private/followed/top', asyncHandler(PlaylistController.getManyFollowedPrivateTop));
router.get(
  '/private/followed/recent',
  asyncHandler(PlaylistController.getManyFollowedPrivateRecent)
);
router.get(
  '/private/followed/oldest',
  asyncHandler(PlaylistController.getManyFollowedPrivateOldest)
);
router.get('/private/followed/az', asyncHandler(PlaylistController.getManyFollowedPrivateAZ));

router.get('/tag', asyncHandler(PlaylistController.searchPlaylistTags));
router.get('/public/recent', asyncHandler(PlaylistController.getManyPublicRecent));
router.get('/public/top', asyncHandler(PlaylistController.getManyPublicTop));

router.post('/', asyncHandler(PlaylistController.createPlaylist));

router.get(
  '/:playlist_id_text/resources/private-all',
  asyncHandler(PlaylistResourceController.getAllByPlaylistIdTextPrivate)
);
router.get(
  '/:playlist_id_text/resources/queue-by-list-position',
  asyncHandler(PlaylistResourceController.getManyForQueueByListPosition)
);
router.get(
  '/:playlist_id_text/resources/shuffle',
  asyncHandler(PlaylistResourceController.getManyByPlaylistShuffle)
);
router.get(
  '/:playlist_id_text/resources',
  asyncHandler(PlaylistResourceController.getManyByPlaylistIdText)
);
router.get('/:playlist_id_text', asyncHandler(PlaylistController.getPlaylistById));
router.patch('/:playlist_id_text', asyncHandler(PlaylistController.updatePlaylist));
router.delete('/:playlist_id_text', asyncHandler(PlaylistController.deletePlaylist));

router.post(
  '/:playlist_id_text/clip/:clip_id_text/first',
  asyncHandler(PlaylistResourceClipController.addClipToPlaylistFirst)
);
router.post(
  '/:playlist_id_text/clip/:clip_id_text/between',
  asyncHandler(PlaylistResourceClipController.addClipToPlaylistBetween)
);
router.post(
  '/:playlist_id_text/clip/:clip_id_text/last',
  asyncHandler(PlaylistResourceClipController.addClipToPlaylistLast)
);
router.delete(
  '/:playlist_id_text/clip/:clip_id_text',
  asyncHandler(PlaylistResourceClipController.removeClipFromPlaylist)
);

router.post(
  '/:playlist_id_text/item/:item_id_text/first',
  asyncHandler(PlaylistResourceItemController.addItemToPlaylistFirst)
);
router.post(
  '/:playlist_id_text/item/:item_id_text/between',
  asyncHandler(PlaylistResourceItemController.addItemToPlaylistBetween)
);
router.post(
  '/:playlist_id_text/item/:item_id_text/last',
  asyncHandler(PlaylistResourceItemController.addItemToPlaylistLast)
);
router.delete(
  '/:playlist_id_text/item/:item_id_text',
  asyncHandler(PlaylistResourceItemController.removeItemFromPlaylist)
);

router.post(
  '/:playlist_id_text/item-add-by-rss/first',
  asyncHandler(PlaylistResourceItemAddByRSSController.addItemAddByRSSToPlaylistFirst)
);
router.post(
  '/:playlist_id_text/item-add-by-rss/between',
  asyncHandler(PlaylistResourceItemAddByRSSController.addItemAddByRSSToPlaylistBetween)
);
router.post(
  '/:playlist_id_text/item-add-by-rss/last',
  asyncHandler(PlaylistResourceItemAddByRSSController.addItemAddByRSSToPlaylistLast)
);
router.delete(
  '/:playlist_id_text/item-add-by-rss/:add_by_rss_hash_id',
  asyncHandler(PlaylistResourceItemAddByRSSController.removeItemAddByRSSFromPlaylist)
);

router.post(
  '/:playlist_id_text/item-soundbite/:soundbite_id_text/first',
  asyncHandler(PlaylistResourceItemSoundbiteController.addItemSoundbiteToPlaylistFirst)
);
router.post(
  '/:playlist_id_text/item-soundbite/:soundbite_id_text/between',
  asyncHandler(PlaylistResourceItemSoundbiteController.addItemSoundbiteToPlaylistBetween)
);
router.post(
  '/:playlist_id_text/item-soundbite/:soundbite_id_text/last',
  asyncHandler(PlaylistResourceItemSoundbiteController.addItemSoundbiteToPlaylistLast)
);
router.delete(
  '/:playlist_id_text/item-soundbite/:soundbite_id_text',
  asyncHandler(PlaylistResourceItemSoundbiteController.removeItemSoundbiteFromPlaylist)
);

export const playlistRouter = router;
