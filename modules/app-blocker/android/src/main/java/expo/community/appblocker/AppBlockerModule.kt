package expo.community.appblocker

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppBlockerModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("AppBlocker")

    /** All launchable apps on the device (for the blocklist picker). */
    Function("getInstalledApps") {
      val pm = context.packageManager
      val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      @Suppress("DEPRECATION")
      val resolved = pm.queryIntentActivities(launcherIntent, 0)
      resolved
        .mapNotNull { info ->
          val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
          if (pkg == context.packageName) return@mapNotNull null
          mapOf(
            "packageName" to pkg,
            "name" to (info.loadLabel(pm)?.toString() ?: pkg),
          )
        }
        .distinctBy { it["packageName"] }
        .sortedBy { (it["name"] as String).lowercase() }
    }

    /** Whether the user has granted Usage Access (required to detect foreground app). */
    Function("hasUsagePermission") {
      val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName,
          )
        } else {
          @Suppress("DEPRECATION")
          appOps.checkOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName,
          )
        }
      mode == AppOpsManager.MODE_ALLOWED
    }

    /** Open the system Usage Access settings screen. */
    Function("requestUsagePermission") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Whether we may draw the blocking overlay over other apps. */
    Function("hasOverlayPermission") {
      Settings.canDrawOverlays(context)
    }

    /** Open the system "Display over other apps" settings screen. */
    Function("requestOverlayPermission") {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}"),
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Start strict blocking of [packages] until [endsAtMs] (epoch ms). */
    Function("startBlocking") { packages: List<String>, endsAtMs: Double, totalMs: Double ->
      try {
        BlockerService.start(context, packages, endsAtMs.toLong(), totalMs.toLong())
        true
      } catch (e: Exception) {
        false
      }
    }

    Function("stopBlocking") {
      BlockerService.stop(context)
    }

    Function("isBlocking") {
      BlockerService.isRunning
    }

    /**
     * Returns the package name of the last blocked launch attempt and clears
     * it, or null. Polled by JS when the app returns to the foreground so it
     * can show the full-screen blocking UI.
     */
    Function("consumeBlockedAttempt") {
      val pkg = BlockerService.lastBlockedPackage
      BlockerService.lastBlockedPackage = null
      pkg
    }
  }
}
