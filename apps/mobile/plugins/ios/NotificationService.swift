import UserNotifications

/// Attaches the remote image before iOS presents the notification.
/// Without this extension, iOS shows the app icon and ignores the image URL.
final class NotificationService: UNNotificationServiceExtension {
  private let lock = NSLock()
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var bestAttemptContent: UNMutableNotificationContent?
  private var delivered = false

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      finish(request.content)
      return
    }
    bestAttemptContent = content
    guard
      let imageUrl = notificationImageUrl(userInfo: content.userInfo),
      let remoteUrl = URL(string: imageUrl)
    else {
      finish(content)
      return
    }

    let task = URLSession.shared.downloadTask(with: remoteUrl) { location, _, _ in
      if let location,
        let attachment = notificationAttachment(downloadedFrom: location, source: remoteUrl)
      {
        content.attachments = [attachment]
      }
      self.finish(content)
    }
    task.resume()
  }

  override func serviceExtensionTimeWillExpire() {
    if let bestAttemptContent {
      finish(bestAttemptContent)
    }
  }

  private func finish(_ content: UNNotificationContent) {
    lock.lock()
    let handler = delivered ? nil : contentHandler
    delivered = true
    lock.unlock()
    handler?(content)
  }
}

func notificationImageUrl(userInfo: [AnyHashable: Any]) -> String? {
  if let options = userInfo["fcm_options"] as? [AnyHashable: Any],
    let image = nonEmptyString(options["image"])
  {
    return image
  }
  return nonEmptyString(userInfo["image"])
}

func notificationAttachment(downloadedFrom location: URL, source: URL) -> UNNotificationAttachment? {
  let destination = FileManager.default.temporaryDirectory
    .appendingPathComponent(UUID().uuidString)
    .appendingPathExtension(notificationImageExtension(source))
  do {
    try FileManager.default.moveItem(at: location, to: destination)
    return try UNNotificationAttachment(identifier: "image", url: destination, options: nil)
  } catch {
    return nil
  }
}

func notificationImageExtension(_ url: URL) -> String {
  switch url.pathExtension.lowercased() {
  case "png":
    return "png"
  case "gif":
    return "gif"
  default:
    return "jpg"
  }
}

func nonEmptyString(_ value: Any?) -> String? {
  guard let text = value as? String else {
    return nil
  }
  let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
  return trimmed.isEmpty ? nil : trimmed
}
