javascript
/**
 * ============================================================================
 * SUPABASE CONFIGURATION, REAL-TIME CONNECTION VALIDATOR & TIME HELPERS
 * Production Mode - Tidak ada fallback dummy data atau simulasi palsu.
 * ============================================================================
 */

// Ganti kedua nilai berikut dengan Project URL & Anon Public Key asli dari:
// Supabase Dashboard -> Project Settings -> API
const SUPABASE_URL = "https://vflbunnyzrcvichgideo.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_TYswHuFE-XCsW-Yo7JaiXA_mlO-8b1y";

const ADMIN_SESSION_STORAGE_KEY = "sfq_admin_session_v1";

/**
 * Memeriksa apakah kredensial Supabase sudah dikonfigurasi dengan format valid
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
 * atau kredensial belum diisi.
 */
function showSupabaseErrorBanner(title, message) {
    const existing = document.getElementById("supabase-connection-banner");
    if (existing) {
        existing.remove();
    }

    const banner = document.createElement("div");
    banner.id = "supabase-connection-banner";
    banner.setAttribute("role", "alert");
    banner.className =
        "fixed top-0 left-0 right-0 z-[9999] bg-red-950/95 border-b-2 border-red-500 text-red-100 px-4 py-3 shadow-[0_0_25px_rgba(239,68,68,0.45)] backdrop-blur-md font-mono text-xs md:text-sm";

    banner.innerHTML = `
        <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div class="flex items-start gap-3">
                <span class="inline-flex items-center justify-center w-6 h-6 rounded bg-red-500/20 border border-red-400 text-red-400 font-bold shrink-0">!</span>
                <div>
                    <div class="font-bold text-red-300 tracking-wide uppercase">${escapeHTML(title)}</div>
                    <div class="text-red-200/90 mt-0.5">${escapeHTML(message)}</div>
                </div>
            </div>
            <div class="text-[11px] text-red-300/80 bg-red-900/50 border border-red-700/60 px-2.5 py-1 rounded shrink-0">
                STATUS: DISCONNECTED
            </div>
        </div>
    `;

    document.body.prepend(banner);
    document.body.style.paddingTop = `${banner.offsetHeight}px`;
}

/**
 * Menghapus banner peringatan jika koneksi berhasil dipulihkan
 */
function clearSupabaseErrorBanner() {
    const existing = document.getElementById("supabase-connection-banner");
    if (existing) {
        existing.remove();
        document.body.style.paddingTop = "";
    }
}

/**
 * Validasi koneksi nyata ke server Supabase saat halaman dimuat
 * @returns {Promise<{connected: boolean, error: string|null}>}
 */
async function validateSupabaseConnection() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
        const msg = "Library @supabase/supabase-js@2 gagal dimuat dari CDN. Periksa koneksi internet Anda.";
        showSupabaseErrorBanner("SUPABASE SDK LOAD ERROR", msg);
        return { connected: false, error: msg };
    }

    if (!isSupabaseConfigured() || !db) {
        const msg =
            "SUPABASE_URL atau SUPABASE_ANON_KEY belum diisi di file supabase-config.js. Masukkan kredensial Supabase asli Anda untuk mengaktifkan sistem.";
        showSupabaseErrorBanner("KONFIGURASI SUPABASE DIPERLUKAN", msg);
        return { connected: false, error: msg };
    }

    try {
        // Lakukan query ringan yang nyata ke tabel licenses untuk memastikan database & RLS aktif
        const { error } = await db
            .from("licenses")
            .select("id", { count: "exact", head: true });

        if (error) {
            const msg = `Gagal berkomunikasi dengan database Supabase (${error.code || "DB_ERR"}): ${error.message}`;
            showSupabaseErrorBanner("KONEKSI SUPABASE GAGAL", msg);
            return { connected: false, error: msg };
        }

        clearSupabaseErrorBanner();
        return { connected: true, error: null };
    } catch (err) {
        const msg = `Tidak dapat menjangkau server Supabase: ${err.message || "Network Error"}`;
        showSupabaseErrorBanner("SUPABASE UNREACHABLE", msg);
        return { connected: false, error: msg };
    }
}

/**
 * ============================================================================
 * HELPER FUNCTIONS (WAKTU, FORMATTER, KEAMANAN & CRYPTO KEY)
 * ============================================================================
 */

/**
 * Escaping HTML untuk mencegah XSS saat merender teks dari database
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
 * Mengonversi total detik menjadi format 'Xd Xh Xm Xs'
 * @param {number} totalSeconds
 * @returns {string}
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
 * Menghitung selisih waktu real-time dalam detik terhadap timestamp expires_at
 * @param {string|null} expiresAtISO
 * @returns {number} sisa detik (>= 0)
 */
function calculateRemainingSeconds(expiresAtISO) {
    if (!expiresAtISO) return 0;
    const expiresMs = new Date(expiresAtISO).getTime();
    if (Number.isNaN(expiresMs)) return 0;
    const diffMs = expiresMs - Date.now();
    return Math.max(0, Math.floor(diffMs / 1000));
}

/**
 * Menghitung status & string countdown lengkap untuk sebuah record license
 * @param {Object} licenseRow
 * @returns {{status: 'LIFETIME'|'PENDING'|'ACTIVE'|'EXPIRED', text: string, remainingSeconds: number|null}}
 */
function getLicenseTimeStatus(licenseRow) {
    if (!licenseRow) {
        return { status: "EXPIRED", text: "0d 0h 0m 0s", remainingSeconds: 0 };
    }

    if (licenseRow.is_lifetime) {
        return { status: "LIFETIME", text: "LIFETIME ∞", remainingSeconds: null };
    }

    // Belum pernah diaktivasi oleh client
    if (!licenseRow.activated_at || !licenseRow.expires_at) {
        const configuredSec = Math.max(0, Number(licenseRow.duration_seconds) || 0);
        return {
            status: "PENDING",
            text: `READY (${formatDurationSeconds(configuredSec)})`,
            remainingSeconds: configuredSec
        };
    }

    const remaining = calculateRemainingSeconds(licenseRow.expires_at);
    if (remaining <= 0) {
        return {
            status: "EXPIRED",
            text: "EXPIRED (0d 0h 0m 0s)",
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
 * Format timestamp ISO menjadi tanggal & jam lokal yang rapi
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
    const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Tanpa karakter ambigu O/0/I/1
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

// Jalankan validasi koneksi otomatis saat DOM siap di semua halaman
document.addEventListener("DOMContentLoaded", () => {
    validateSupabaseConnection();
});