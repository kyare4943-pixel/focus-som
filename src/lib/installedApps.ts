export interface AppInfo {
  id: string;
  name: string;
  emoji: string;
  category:
    | "social"
    | "video"
    | "browser"
    | "productivity"
    | "gaming"
    | "shopping"
    | "music"
    | "installed";
}

export const POPULAR_APPS: AppInfo[] = [
  // Social
  { id: "com.whatsapp", name: "WhatsApp", emoji: "💬", category: "social" },
  { id: "com.whatsapp.w4b", name: "WhatsApp Business", emoji: "💼", category: "social" },
  { id: "com.instagram.android", name: "Instagram", emoji: "📸", category: "social" },
  { id: "com.instagram.lite", name: "Instagram Lite", emoji: "📸", category: "social" },
  { id: "com.zhiliaoapp.musically", name: "TikTok", emoji: "🎵", category: "social" },
  { id: "com.zhiliaoapp.musically.go", name: "TikTok Lite", emoji: "🎵", category: "social" },
  { id: "com.facebook.katana", name: "Facebook", emoji: "👥", category: "social" },
  { id: "com.facebook.lite", name: "Facebook Lite", emoji: "👥", category: "social" },
  { id: "com.facebook.orca", name: "Messenger", emoji: "💬", category: "social" },
  { id: "com.twitter.android", name: "X (Twitter)", emoji: "🐦", category: "social" },
  { id: "com.snapchat.android", name: "Snapchat", emoji: "👻", category: "social" },
  { id: "org.telegram.messenger", name: "Telegram", emoji: "✈️", category: "social" },
  { id: "com.instagram.barcelona", name: "Threads", emoji: "🧵", category: "social" },
  { id: "com.discord", name: "Discord", emoji: "🎮", category: "social" },
  { id: "com.linkedin.android", name: "LinkedIn", emoji: "💼", category: "social" },
  { id: "com.reddit.frontpage", name: "Reddit", emoji: "🤖", category: "social" },
  { id: "com.pinterest", name: "Pinterest", emoji: "📌", category: "social" },
  { id: "com.tumblr", name: "Tumblr", emoji: "🖊️", category: "social" },
  { id: "com.viber.voip", name: "Viber", emoji: "📞", category: "social" },
  { id: "com.imo.android.imoim", name: "imo", emoji: "📹", category: "social" },
  { id: "com.tencent.mm", name: "WeChat", emoji: "💚", category: "social" },
  { id: "org.thoughtcrime.securesms", name: "Signal", emoji: "🔵", category: "social" },
  { id: "com.bereal.ft", name: "BeReal", emoji: "📷", category: "social" },
  // Video
  { id: "com.google.android.youtube", name: "YouTube", emoji: "▶️", category: "video" },
  { id: "com.netflix.mediaclient", name: "Netflix", emoji: "🎬", category: "video" },
  { id: "com.amazon.avod.thirdpartyclient", name: "Prime Video", emoji: "🎥", category: "video" },
  { id: "com.hbo.hbonow", name: "HBO Max", emoji: "📺", category: "video" },
  { id: "tv.twitch.android.app", name: "Twitch", emoji: "🟣", category: "video" },
  { id: "com.disney.disneyplus", name: "Disney+", emoji: "🏰", category: "video" },
  { id: "com.dailymotion.dailymotion", name: "Dailymotion", emoji: "🎞️", category: "video" },
  // Browser
  { id: "com.android.chrome", name: "Chrome", emoji: "🌐", category: "browser" },
  { id: "org.mozilla.firefox", name: "Firefox", emoji: "🦊", category: "browser" },
  { id: "com.opera.browser", name: "Opera", emoji: "🔴", category: "browser" },
  { id: "com.brave.browser", name: "Brave", emoji: "🦁", category: "browser" },
  // Productivity
  { id: "com.google.android.gm", name: "Gmail", emoji: "📧", category: "productivity" },
  { id: "com.microsoft.teams", name: "Teams", emoji: "🏢", category: "productivity" },
  { id: "com.Slack", name: "Slack", emoji: "💬", category: "productivity" },
  { id: "com.microsoft.office.outlook", name: "Outlook", emoji: "📨", category: "productivity" },
  { id: "com.google.android.apps.docs", name: "Google Docs", emoji: "📄", category: "productivity" },
  // Music
  { id: "com.spotify.music", name: "Spotify", emoji: "🎧", category: "music" },
  { id: "com.google.android.music", name: "YouTube Music", emoji: "🎶", category: "music" },
  { id: "com.apple.android.music", name: "Apple Music", emoji: "🍎", category: "music" },
  { id: "com.soundcloud.android", name: "SoundCloud", emoji: "🎵", category: "music" },
  { id: "com.anghami", name: "Anghami", emoji: "🎶", category: "music" },
  // Gaming
  { id: "com.supercell.clashofclans", name: "Clash of Clans", emoji: "⚔️", category: "gaming" },
  { id: "com.supercell.clashroyale", name: "Clash Royale", emoji: "👑", category: "gaming" },
  { id: "com.supercell.brawlstars", name: "Brawl Stars", emoji: "⭐", category: "gaming" },
  { id: "com.pubg.imobile", name: "PUBG Mobile", emoji: "🎯", category: "gaming" },
  { id: "com.garena.freefire", name: "Free Fire", emoji: "🔥", category: "gaming" },
  { id: "com.roblox.client", name: "Roblox", emoji: "🧱", category: "gaming" },
  { id: "com.activision.callofduty.shooter", name: "Call of Duty", emoji: "🔫", category: "gaming" },
  { id: "com.king.candycrushsaga", name: "Candy Crush", emoji: "🍬", category: "gaming" },
  { id: "com.kiloo.subwaysurf", name: "Subway Surfers", emoji: "🏃", category: "gaming" },
  { id: "com.miniclip.eightballpool", name: "8 Ball Pool", emoji: "🎱", category: "gaming" },
  { id: "com.ludo.king", name: "Ludo King", emoji: "🎲", category: "gaming" },
  { id: "com.konami.pesam", name: "eFootball", emoji: "⚽", category: "gaming" },
  { id: "com.ea.gp.fifamobile", name: "FC Mobile", emoji: "⚽", category: "gaming" },
  { id: "com.innersloth.spacemafia", name: "Among Us", emoji: "🚀", category: "gaming" },
  // Shopping
  { id: "com.amazon.mShop.android.shopping", name: "Amazon", emoji: "📦", category: "shopping" },
  { id: "com.ebay.mobile", name: "eBay", emoji: "🛒", category: "shopping" },
  { id: "com.alibaba.aliexpresshd", name: "AliExpress", emoji: "🛍️", category: "shopping" },
  { id: "com.zzkko", name: "SHEIN", emoji: "👗", category: "shopping" },
  { id: "com.einnovation.temu", name: "Temu", emoji: "🧧", category: "shopping" },
  { id: "com.jumia.android", name: "Jumia", emoji: "🛒", category: "shopping" },
];

export const APP_CATEGORIES = ["social", "video", "browser", "productivity", "gaming", "shopping", "music"] as const;

export function appById(id: string): AppInfo | undefined {
  return POPULAR_APPS.find((a) => a.id === id);
}

/** Display name + emoji for any package, curated or not. */
export function labelForPackage(id: string): { name: string; emoji: string } {
  const known = appById(id);
  if (known) return { name: known.name, emoji: known.emoji };
  const noise = new Set(["com", "org", "net", "io", "co", "android", "app", "apps", "mobile", "free"]);
  const segments = id.split(".").filter((s) => !noise.has(s.toLowerCase()));
  const raw = segments[segments.length - 1] ?? id;
  return { name: raw.charAt(0).toUpperCase() + raw.slice(1), emoji: "📱" };
}
