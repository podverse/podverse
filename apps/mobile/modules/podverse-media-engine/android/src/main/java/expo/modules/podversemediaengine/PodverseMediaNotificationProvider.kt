package expo.modules.podversemediaengine

import android.content.Context
import android.os.Bundle
import androidx.media3.common.Player
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionCommand
import com.google.common.collect.ImmutableList

/**
 * The media notification is also the lock screen. Media3's default buttons are previous, play,
 * and next, so a podcast would never show a time jump. This provider keeps that row for music
 * and swaps in a 10-second jump back and a 30-second jump forward when those commands are the
 * ones the player offers.
 */
@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
class PodverseMediaNotificationProvider(private val appContext: Context) :
  DefaultMediaNotificationProvider(appContext) {

  override fun getMediaButtons(
    session: MediaSession,
    playerCommands: Player.Commands,
    customLayout: ImmutableList<CommandButton>,
    showPauseButton: Boolean,
  ): ImmutableList<CommandButton> {
    val showTrackSkips =
      playerCommands.containsAny(
        Player.COMMAND_SEEK_TO_PREVIOUS,
        Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM,
        Player.COMMAND_SEEK_TO_NEXT,
        Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
      )
    val showTimeJumps =
      playerCommands.containsAny(Player.COMMAND_SEEK_BACK, Player.COMMAND_SEEK_FORWARD)
    if (showTrackSkips || !showTimeJumps) {
      return super.getMediaButtons(session, playerCommands, customLayout, showPauseButton)
    }

    val buttons = ImmutableList.builder<CommandButton>()
    var compactIndex = 0
    if (playerCommands.contains(Player.COMMAND_SEEK_BACK)) {
      buttons.add(
        commandButton(
          CommandButton.ICON_SKIP_BACK_10,
          Player.COMMAND_SEEK_BACK,
          androidx.media3.session.R.string.media3_controls_seek_back_description,
          compactIndex,
        )
      )
      compactIndex += 1
    }
    if (playerCommands.contains(Player.COMMAND_PLAY_PAUSE)) {
      val icon = if (showPauseButton) CommandButton.ICON_PAUSE else CommandButton.ICON_PLAY
      val description =
        if (showPauseButton) {
          androidx.media3.session.R.string.media3_controls_pause_description
        } else {
          androidx.media3.session.R.string.media3_controls_play_description
        }
      buttons.add(commandButton(icon, Player.COMMAND_PLAY_PAUSE, description, compactIndex))
      compactIndex += 1
    }
    if (playerCommands.contains(Player.COMMAND_SEEK_FORWARD)) {
      buttons.add(
        commandButton(
          CommandButton.ICON_SKIP_FORWARD_30,
          Player.COMMAND_SEEK_FORWARD,
          androidx.media3.session.R.string.media3_controls_seek_forward_description,
          compactIndex,
        )
      )
    }
    for (button in customLayout) {
      val command = button.sessionCommand
      if (command != null && command.commandCode == SessionCommand.COMMAND_CODE_CUSTOM) {
        buttons.add(button)
      }
    }
    return buttons.build()
  }

  private fun commandButton(
    icon: Int,
    playerCommand: Int,
    descriptionRes: Int,
    compactIndex: Int,
  ): CommandButton {
    val extras = Bundle()
    extras.putInt(COMMAND_KEY_COMPACT_VIEW_INDEX, compactIndex)
    return CommandButton.Builder(icon)
      .setPlayerCommand(playerCommand)
      .setDisplayName(appContext.getString(descriptionRes))
      .setExtras(extras)
      .build()
  }
}
