## Last Add by RSS parse failure

- Surfaces: mobile
- Change: The device feed stores a failure code from the last completed Add by RSS parse. A server
  status of failed, or a parsed payload that could not be read into episodes, sets it. A poll that
  ends while the parse is still queued or processing leaves the stored code as it is. A later parse
  that stores episodes, or comes back unchanged, clears it. The code is not taken from the error
  log, so a later success clears the mark while the old error-log row stays. Home and the Add by
  RSS library show an alert icon on the feed row and on the grid cell, beside the unseen dot when
  the feed also has unseen episodes. The Add by RSS feed screen shows a sentence above the channel
  header: the credential notice when the code is a credential failure, otherwise the parse-failed
  notice. The sentence does not include the feed URL or the saved username and password. Signed-out
  device parses use the same mark.
- Who notices: someone whose Add by RSS feed failed the last time it was read
- Operator steps: none
