## Value time-split remote item guids

- Surfaces: parser, orm
- Change: A value time-split that points at another episode stores that episode's guid up to 2083
  characters, the same limit as the episode record. A later parse replaces a shorter guid already
  stored on that split, so lookup can match the episode.
- Who notices: a feed whose value time-split names an episode with a long guid; after the next
  parse, that pointer can resolve to the episode
- Operator steps: none
