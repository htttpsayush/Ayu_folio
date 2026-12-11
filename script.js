/* ============================================================
   script.js — Ayush OS Portfolio Core Logic

   INDEX:
   1. Initialization (Icons, GSAP, Window Stack State)
   2. Window Management (openWin / closeWin / smartClose)
   3. Smooth Dock Magnification (rAF + Lerp)
   4. Theme Toggle (Dark / Light Wallpaper & Mode)
   5. Draggable Windows & About Me Outside-Click Close
   6. Email Link Setup
   ============================================================ */


/* ============================================================
   1. INITIALIZATION
   ============================================================ */
lucide.createIcons();
gsap.registerPlugin(Draggable);

let topZ = 1300;      // Keeps opened windows above dock (z-1000) & open folder (z-1200)
let windowOrder = []; // LIFO stack of open window IDs for "Clear Desktop"
const isMobile = () => window.innerWidth <= 768;


/* ============================================================
   2. WINDOW MANAGEMENT
   ============================================================ */

// Opens a window by ID, centers it on desktop, and brings it to front
function openWin(id) {
    const win = document.getElementById(id);
    if (!win) return;

    if (win.style.display !== 'block') windowOrder.push(id);
    win.style.display = 'block';
    win.style.zIndex  = ++topZ;

    if (!isMobile()) {
        gsap.set(win, {
            left: (window.innerWidth  - win.offsetWidth)  / 2,
            top:  (window.innerHeight - win.offsetHeight) / 2
        });
    }

    gsap.to(win, {
        opacity: 1,
        scale: 1,
        duration: 0.35,
        ease: 'back.out(1.2)',
        onComplete: () => window.dispatchEvent(new CustomEvent(`${id}-open`))
    });

    // Notify listeners (e.g. about-paper.js) immediately when window opens
    window.dispatchEvent(new CustomEvent(`${id}-open`));
}

// Closes a window with a smooth shrink + fade animation
function closeWin(id) {
    const win = document.getElementById(id);
    if (!win) return;

    windowOrder = windowOrder.filter(item => item !== id);
    gsap.to(win, {
        opacity: 0,
        scale: 0.92,
        duration: 0.2,
        onComplete: () => { win.style.display = 'none'; }
    });
}

// Closes the most recently opened window (called by Clear Desktop dock icon)
function smartClose() {
    if (windowOrder.length > 0) closeWin(windowOrder.pop());
}


/* ============================================================
   3. SMOOTH DOCK MAGNIFICATION (rAF + Lerp)
   Uses batched DOM reads/writes in requestAnimationFrame for 60fps+ smoothness
   ============================================================ */
const dock = document.getElementById('dock');
const dockIcons = Array.from(document.querySelectorAll('.dock-icon'));
const projectsFolderEl = document.getElementById('projects-dock-folder');
const dockScales = dockIcons.map(() => ({ current: 1, target: 1 }));
let dockMouseX = null;
let dockRaf = 0;

function applyDockIconSize(icon, scale) {
    const base = isMobile() ? 36 : 48;
    const size = base * scale;
    icon.style.width  = `${size.toFixed(2)}px`;
    icon.style.height = `${size.toFixed(2)}px`;

    // Sync the 3D Projects folder scale directly with its dock slot size
    if (icon === projectsFolderEl) {
        const scaleWrap  = icon.firstElementChild;
        const folderRoot = scaleWrap?.firstElementChild;
        if (scaleWrap && folderRoot) {
            const baseW = folderRoot.offsetWidth || 291.2;
            scaleWrap.style.setProperty('--dock-folder-scale', (size / baseW).toFixed(4));
        }
    }
}

function tickDock() {
    dockRaf = 0;
    let busy = false;

    if (!isMobile() && dockMouseX !== null) {
        // Batch all layout reads before any writes to avoid layout thrashing
        const centers = dockIcons.map(icon => {
            const rect = icon.getBoundingClientRect();
            return rect.left + rect.width / 2;
        });
        dockIcons.forEach((_, i) => {
            const distance = Math.abs(dockMouseX - centers[i]);
            dockScales[i].target = Math.max(1, 1.65 - distance / 145);
        });
    } else {
        dockScales.forEach(s => { s.target = 1; });
    }

    dockIcons.forEach((icon, i) => {
        const s = dockScales[i];
        const diff = s.target - s.current;
        if (Math.abs(diff) > 0.002) {
            s.current += diff * 0.22;
            busy = true;
        } else {
            s.current = s.target;
        }
        applyDockIconSize(icon, s.current);
    });

    if (busy) dockRaf = requestAnimationFrame(tickDock);
}

function wakeDock() {
    if (!dockRaf) dockRaf = requestAnimationFrame(tickDock);
}

if (dock) {
    dock.addEventListener('mousemove', e => {
        if (isMobile()) return;
        dockMouseX = e.clientX;
        wakeDock();
    });

    dock.addEventListener('mouseleave', () => {
        dockMouseX = null;
        wakeDock();
    });
}


/* ============================================================
   4. THEME TOGGLE (Dark ↔ Light)
   ============================================================ */
const themeToggleBtn = document.getElementById('theme-toggle');
if (themeToggleBtn) {
    themeToggleBtn.onclick = () => {
        const isLight = document.body.classList.toggle('light-mode');
        themeToggleBtn.textContent = isLight ? '☀️' : '🌙';
        document.body.style.backgroundImage = isLight
            ? "url('wallpaper-light.jpg')"
            : "url('wallpaper-dark.jpg')";
    };
}


/* ============================================================
   5. DRAGGABLE WINDOWS & ABOUT PAPER CLOSE
   ============================================================ */
document.querySelectorAll('.window').forEach(win => {
    const handle = win.querySelector('.handle');
    if (!isMobile() && handle) {
        Draggable.create(win, { trigger: handle, bounds: 'body' });
    }
    // Clicking any window brings it to the front
    win.onmousedown = () => { win.style.zIndex = ++topZ; };
});

// Close the About Me paper window when clicking outside the paper sheet
const aboutWinEl = document.getElementById('win-about');
if (aboutWinEl) {
    aboutWinEl.addEventListener('click', e => {
        if (
            e.target === aboutWinEl ||
            e.target.id === 'about-paper-stage' ||
            e.target.classList.contains('paper-crumple')
        ) {
            closeWin('win-about');
        }
    });
}


/* ============================================================
   6. EMAIL LINK SETUP
   Built via JS to prevent automated email scrapers / Cloudflare scrambling
   ============================================================ */
const email = 'ac.ayush2007' + '@' + 'gmail.com';
const emailLink = document.getElementById('email-link');
const emailText = document.getElementById('email-text');
if (emailLink) emailLink.href = `mailto:${email}`;
if (emailText) emailText.textContent = email;
