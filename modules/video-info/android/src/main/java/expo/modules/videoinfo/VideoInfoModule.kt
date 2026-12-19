package expo.modules.videoinfo

import android.media.MediaMetadataRetriever
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// A local video's length, read from the file like the iOS app's
// ShadowRecordings.duration(of:). Used for the rows of "My recordings".
class VideoInfoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VideoInfo")

    // Seconds, or 0 if the file can't be read. Runs off the main thread.
    AsyncFunction("durationAsync") { uri: String ->
      val context = appContext.reactContext ?: return@AsyncFunction 0.0
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(context, Uri.parse(uri))
        val ms = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        ms / 1000.0
      } catch (e: Exception) {
        0.0
      } finally {
        try {
          retriever.release()
        } catch (e: Exception) {
          // Already released.
        }
      }
    }
  }
}
