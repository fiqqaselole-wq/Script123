javascript
/**
 * ============================================================================
 * SUPABASE CONFIGURATION, REAL-TIME CONNECTION VALIDATOR & HELPERS
 * Production Mode - Tidak ada dummy data atau simulasi palsu.
 * ============================================================================
 */

// Ganti kedua nilai berikut dengan Project URL & Anon Public Key asli dari:
// Supabase Dashboard -> Project Settings -> API
const SUPABASE_URL = "https://vflbunnyzrcvichgideo.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_TYswHuFE-XCsW-Yo7JaiXA_mlO-8b1y";

const ADMIN_SESSION_STORAGE_KEY = "sfq_admin_session_v1";

/**
 * Memeriksa apakah kredensial Supabase sudah diisi dengan format URL valid
 */
function isSupabaseConfigured() {
    if (
        !SUPABASE_URL ||
        !SUPABASE_ANON_KEY ||
        SUPABASE_URL.includes("MASUKKAN_SUPABASE_URL_ANDA") ||
        SUPABASE_ANON_KEY.includes("MASUKKAN_SUPABASE_ANON_KEY_ANDA")
    ) {
        return false;
    }

    try {
        const parsed = new URL(SUPABASE_URL);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch (_) {
        return false;
    }
}

/**
 * Inisialisasi Supabase Client (@supabase/supabase-js@2)
 */
let db = null;
if (window.supabase && typeof window.supabase.createClient === "function" && isSupabaseConfigured()) {
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        },
        realtime: {
            params: {
                eventsPerSecond: 10
            }
        }
    });
}

/**
 * Menampilkan banner peringatan merah di bagian atas layar jika koneksi gagal
 */
function showSupabaseErrorBanner(title, message) {
    const existing = document.getElementById("supabase-connection-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "supabase-connection-banner";
    banner.setAttribute("role", "alert");
    banner.className =
        "fixed top-0 left-0 right-0 z-[9999] bg-red-950/95 border-b border-red-500/60 text-red-100 px-4 py-2.5 backdrop-blur-md font-mono text-xs";

    banner.innerHTML = `
        <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
                <span class="inline-flex items-center justify-center w-5 h-5 rounded bg-red-500/20 border border-red-500/50 text-red-300 font-bold shrink-0">!</span>
                <div>
                    <span class="font-semibold text-red-200">${escapeHTML(title)}:</span>
                    <span class="text-red-200/85 ml-1">${escapeHTML(message)}</span>
                </div>
            </div>
            <span class="text-[11px] text-red-300 bg-red-900/40 border border-red-700/50 px-2 py-0.5 rounded shrink-0">
                Disconnected
            </span>
        </div>
    `;

    document.body.prepend(banner);
    document.body.style.paddingTop = `${banner.offsetHeight}px`;
}

function clearSupabaseErrorBanner() {
    const existing = document.getElementById("supabase-connection-banner");
    if (existing) {
        existing.remove();
        document.body.style.paddingTop = "";
    }
}

/**
 * Validasi koneksi nyata ke server Supabase saat halaman dimuat
 */
async function validateSupabaseConnection() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
        const msg = "Library @supabase/supabase-js@2 gagal dimuat dari CDN.";
        showSupabaseErrorBanner("SDK Load Error", msg);
        return { connected: false, error: msg };
    }

    if (!isSupabaseConfigured() || !db) {
        const msg = "SUPABASE_URL atau SUPABASE_ANON_KEY belum diisi pada file supabase-config.js.";
        showSupabaseErrorBanner("Konfigurasi Diperlukan", msg);
        return { connected: false, error: msg };
    }

    try {
        const { error } = await db
            .from("licenses")
            .select("id", { count: "exact", head: true });

        if (error) {
            const msg = `Query gagal (${error.code || "DB_ERR"}): ${error.message}`;
            showSupabaseErrorBanner("Koneksi Supabase Gagal", msg);
            return { connected: false, error: msg };
        }

        clearSupabaseErrorBanner();
        return { connected: true, error: null };
    } catch (err) {
        const msg = `Tidak dapat menjangkau server Supabase: ${err.message || "Network Error"}`;
        showSupabaseErrorBanner("Supabase Unreachable", msg);
        return { connected: false, error: msg };
    }
}

/**
 * Escaping HTML untuk mencegah XSS
 */
function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Konversi total detik ke format 'Xd Xh Xm Xs'
 */
function formatDurationSeconds(totalSeconds) {
    const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const days = Math.floor(safeSeconds / 86400);
    const hours = Math.floor((safeSeconds % 86400) / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const seconds = safeSeconds % 60;
    return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

/**
 * Menghitung selisih waktu real-time dalam detik terhadap expires_at
 */
function calculateRemainingSeconds(expiresAtISO) {
    if (!expiresAtISO) return 0;
    const expiresMs = new Date(expiresAtISO).getTime();
    if (Number.isNaN(expiresMs)) return 0;
    return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
}

/**
 * Menghitung status & string countdown lengkap untuk record license
 */
function getLicenseTimeStatus(licenseRow) {
    if (!licenseRow) {
        return { status: "EXPIRED", text: "0d 0h 0m 0s", remainingSeconds: 0 };
    }

    if (licenseRow.is_lifetime) {
        return { status: "LIFETIME", text: "Lifetime", remainingSeconds: null };
    }

    if (!licenseRow.activated_at || !licenseRow.expires_at) {
        const configuredSec = Math.max(0, Number(licenseRow.duration_seconds) || 0);
        return {
            status: "PENDING",
            text: `Ready (${formatDurationSeconds(configuredSec)})`,
            remainingSeconds: configuredSec
        };
    }

    const remaining = calculateRemainingSeconds(licenseRow.expires_at);
    if (remaining <= 0) {
        return {
            status: "EXPIRED",
            text: "Expired (0d 0h 0m 0s)",
            remainingSeconds: 0
        };
    }

    return {
        status: "ACTIVE",
        text: formatDurationSeconds(remaining),
        remainingSeconds: remaining
    };
}

/**
 * Format timestamp ISO menjadi tanggal & jam lokal
 */
function formatDateTime(isoString) {
    if (!isoString) return "—";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("id-ID", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    });
}

/**
 * Menghasilkan License Key acak kriptografis berformat SFQ-XXXX-XXXX-XXXX
 */
function generateCryptoLicenseKey(prefix = "SFQ") {
    const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const segments = [4, 4, 4];
    const parts = segments.map((len) => {
        const randomValues = new Uint32Array(len);
        window.crypto.getRandomValues(randomValues);
        let segment = "";
        for (let i = 0; i < len; i++) {
            segment += charset[randomValues[i] % charset.length];
        }
        return segment;
    });
    return `${prefix}-${parts.join("-")}`;
}

/**
 * Copy teks ke clipboard dengan fallback
 */
async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
    }
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const ok = document.execCommand("copy");
    textArea.remove();
    return ok;
}

document.addEventListener("DOMContentLoaded", () => {
    validateSupabaseConnection();
});