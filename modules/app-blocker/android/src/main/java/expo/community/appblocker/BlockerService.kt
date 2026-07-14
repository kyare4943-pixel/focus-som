package expo.community.appblocker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Foreground service that enforces focus mode.
 *
 * Every 500 ms it reads the current foreground app from UsageStatsManager.
 * When a blocked app comes to the foreground:
 *  - with "Display over other apps" permission → a full-screen overlay is
 *    drawn directly OVER the blocked app ("Focus Mode is active…") with the
 *    live remaining time, a progress ring and a Continue Focus button;
 *  - without it → the Focus app is brought back to the front (bounce) and
 *    the JS side shows its blocking screen.
 *
 * The service keeps running for the whole session (START_STICKY) and stops
 * itself exactly at [endsAt], removing any overlay.
 */
class BlockerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var blocked: Set<String> = emptySet()
  private var endsAt: Long = 0L
  private var totalMs: Long = 0L
  private var lastRedirect = 0L

  // Overlay state
  private var overlayRoot: View? = null
  private var overlayTime: TextView? = null
  private var overlayApp: TextView? = null
  private var overlayRing: RingView? = null

  private val tick = object : Runnable {
    override fun run() {
      val now = System.currentTimeMillis()
      if (now >= endsAt) {
        // Timer reached 0:00 — blocking ends, apps become accessible again.
        stopSelf()
        return
      }

      val fg = foregroundPackage(now)
      if (fg != null && fg != packageName && blocked.contains(fg)) {
        if (Settings.canDrawOverlays(this@BlockerService)) {
          // Hard wall: cover the blocked app with the blocking screen.
          showOverlay(fg)
        } else if (now - lastRedirect > 700) {
          // Fallback: bounce back into the Focus app (JS shows its screen).
          lastRedirect = now
          lastBlockedPackage = fg
          redirectHome()
        }
      } else if (fg != null) {
        // User left the blocked app (home screen, allowed app, or us).
        hideOverlay()
      }

      updateOverlay(now)
      handler.postDelayed(this, 500)
    }
  }

  /** Latest app brought to the foreground within the last 3 seconds. */
  private fun foregroundPackage(now: Long): String? {
    return try {
      val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val events = usm.queryEvents(now - 3_000, now)
      var latest: String? = null
      val event = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(event)
        @Suppress("DEPRECATION")
        val isForeground =
          event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
              event.eventType == UsageEvents.Event.ACTIVITY_RESUMED)
        if (isForeground) latest = event.packageName
      }
      latest
    } catch (e: Exception) {
      null
    }
  }

  /** Bounce the user straight back into the Focus app. */
  private fun redirectHome() {
    val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or
          Intent.FLAG_ACTIVITY_SINGLE_TOP,
      )
      putExtra("blocked_attempt", true)
    } ?: return
    try {
      startActivity(launch)
    } catch (e: Exception) {
      // Activity start from background can be restricted; the sticky
      // notification below is the fallback signal.
    }
  }

  // ── Overlay ────────────────────────────────────────────────────────────

  private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

  private fun showOverlay(blockedPkg: String) {
    if (overlayRoot != null) {
      // Already visible — just refresh which app it names.
      overlayApp?.text = appLabel(blockedPkg)
      return
    }
    try {
      val wm = getSystemService(WINDOW_SERVICE) as WindowManager
      val view = buildOverlay(blockedPkg)
      val type =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
          @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
        }
      val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        type,
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
          WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
      )
      wm.addView(view, params)
      overlayRoot = view
    } catch (e: Exception) {
      // Overlay failed (permission revoked mid-session, OEM quirk) — fall
      // back to the bounce on the next tick.
    }
  }

  private fun hideOverlay() {
    val view = overlayRoot ?: return
    try {
      (getSystemService(WINDOW_SERVICE) as WindowManager).removeView(view)
    } catch (e: Exception) {}
    overlayRoot = null
    overlayTime = null
    overlayApp = null
    overlayRing = null
  }

  private fun updateOverlay(now: Long) {
    if (overlayRoot == null) return
    val remaining = (endsAt - now).coerceAtLeast(0L)
    val totalSeconds = (remaining + 999) / 1000
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    overlayTime?.text = String.format("%02d:%02d", minutes, seconds)
    if (totalMs > 0) {
      overlayRing?.progress = 1f - remaining.toFloat() / totalMs.toFloat()
      overlayRing?.invalidate()
    }
  }

  private fun appLabel(pkg: String): String {
    return try {
      packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
    } catch (e: Exception) {
      pkg.substringAfterLast('.')
    }
  }

  private fun buildOverlay(blockedPkg: String): View {
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#1E1B4B"))
      setPadding(dp(32), dp(48), dp(32), dp(48))
      isClickable = true // swallow every touch — nothing reaches the app below
    }

    fun addSpace(h: Int) {
      root.addView(View(this), LinearLayout.LayoutParams(1, dp(h)))
    }

    // 🔒 badge
    root.addView(TextView(this).apply {
      text = "🔒"
      textSize = 40f
      gravity = Gravity.CENTER
    })
    addSpace(16)

    root.addView(TextView(this).apply {
      text = "Focus Mode is active"
      setTextColor(Color.WHITE)
      textSize = 24f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    })
    addSpace(8)

    root.addView(TextView(this).apply {
      text = "This app is blocked until your focus session ends."
      setTextColor(Color.parseColor("#BBB9D6"))
      textSize = 15f
      gravity = Gravity.CENTER
    })
    addSpace(12)

    // Which app was blocked
    overlayApp = TextView(this).apply {
      text = appLabel(blockedPkg)
      setTextColor(Color.WHITE)
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      background = GradientDrawable().apply {
        cornerRadius = dp(20).toFloat()
        setColor(Color.parseColor("#33FFFFFF"))
      }
      setPadding(dp(16), dp(8), dp(16), dp(8))
    }
    root.addView(overlayApp)
    addSpace(28)

    // Progress ring with the remaining time inside
    val ringSize = dp(200)
    val ringHolder = FrameLayout(this)
    overlayRing = RingView(this)
    ringHolder.addView(overlayRing, FrameLayout.LayoutParams(ringSize, ringSize))
    overlayTime = TextView(this).apply {
      text = "--:--"
      setTextColor(Color.WHITE)
      textSize = 44f
      gravity = Gravity.CENTER
    }
    ringHolder.addView(
      overlayTime,
      FrameLayout.LayoutParams(ringSize, ringSize).apply { gravity = Gravity.CENTER },
    )
    root.addView(ringHolder, LinearLayout.LayoutParams(ringSize, ringSize))
    addSpace(36)

    // Continue Focus → close overlay and return to the Focus app
    root.addView(TextView(this).apply {
      text = "Continue Focus"
      setTextColor(Color.parseColor("#312E81"))
      textSize = 16f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      background = GradientDrawable().apply {
        cornerRadius = dp(28).toFloat()
        setColor(Color.WHITE)
      }
      setPadding(dp(40), dp(14), dp(40), dp(14))
      setOnClickListener {
        hideOverlay()
        redirectHome()
      }
    })

    return root
  }

  /** Minimal white progress ring drawn with Canvas. */
  private inner class RingView(context: Context) : View(context) {
    var progress = 0f
    private val stroke = dp(12).toFloat()
    private val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      color = Color.parseColor("#2EFFFFFF")
    }
    private val arcPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      strokeCap = Paint.Cap.ROUND
      color = Color.WHITE
    }
    private val rect = RectF()

    override fun onDraw(canvas: Canvas) {
      super.onDraw(canvas)
      val half = stroke / 2f
      rect.set(half, half, width - half, height - half)
      canvas.drawArc(rect, 0f, 360f, false, trackPaint)
      canvas.drawArc(rect, -90f, 360f * progress.coerceIn(0f, 1f), false, arcPaint)
    }
  }

  // ── Service lifecycle ──────────────────────────────────────────────────

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    blocked = intent?.getStringArrayExtra(EXTRA_PACKAGES)?.toSet() ?: blocked
    endsAt = intent?.getLongExtra(EXTRA_ENDS_AT, endsAt) ?: endsAt
    totalMs = intent?.getLongExtra(EXTRA_TOTAL_MS, totalMs) ?: totalMs
    startForeground(NOTIF_ID, buildNotification())
    handler.removeCallbacks(tick)
    handler.post(tick)
    isRunning = true
    return START_STICKY
  }

  private fun buildNotification(): Notification {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Focus session lock",
        NotificationManager.IMPORTANCE_LOW,
      ).apply { description = "Shown while distracting apps are blocked" }
      nm.createNotificationChannel(channel)
    }

    val contentIntent = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(
        this, 0, it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Notification.Builder(this, CHANNEL_ID)
      } else {
        @Suppress("DEPRECATION") Notification.Builder(this)
      }

    return builder
      .setContentTitle("Focus session active")
      .setContentText("${blocked.size} distracting apps are blocked until the timer ends")
      .setSmallIcon(applicationInfo.icon)
      .setOngoing(true)
      .setContentIntent(contentIntent)
      .build()
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    hideOverlay()
    isRunning = false
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  companion object {
    @Volatile
    var isRunning = false
      internal set

    /** Package of the most recent blocked launch attempt (consumed by JS). */
    @Volatile
    var lastBlockedPackage: String? = null

    private const val EXTRA_PACKAGES = "packages"
    private const val EXTRA_ENDS_AT = "endsAt"
    private const val EXTRA_TOTAL_MS = "totalMs"
    private const val NOTIF_ID = 4242
    private const val CHANNEL_ID = "focus-blocker"

    fun start(context: Context, packages: List<String>, endsAt: Long, totalMs: Long) {
      val intent = Intent(context, BlockerService::class.java)
        .putExtra(EXTRA_PACKAGES, packages.toTypedArray())
        .putExtra(EXTRA_ENDS_AT, endsAt)
        .putExtra(EXTRA_TOTAL_MS, totalMs)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, BlockerService::class.java))
    }
  }
}
