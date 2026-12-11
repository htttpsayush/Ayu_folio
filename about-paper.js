import { createPaperCrumple } from './paper-crumple.js';

function createAboutPaperCanvas() {
  const width = 980;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Warm cream paper background
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper vignette
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    width * 0.18,
    width * 0.5,
    height * 0.5,
    width * 0.74
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1, 'rgba(176, 160, 134, 0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal notebook lines
  ctx.strokeStyle = 'rgba(120, 145, 185, 0.13)';
  ctx.lineWidth = 1.5;
  for (let y = 158; y < height - 68; y += 40) {
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(width - 46, y);
    ctx.stroke();
  }

  // Subtle vertical margin line
  ctx.strokeStyle = 'rgba(215, 95, 95, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, 42);
  ctx.lineTo(92, height - 42);
  ctx.stroke();

  // Outer paper border
  ctx.strokeStyle = 'rgba(150, 138, 118, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Decorative masking-tape accent at top center
  ctx.save();
  ctx.translate(width / 2, 18);
  ctx.rotate(-0.025);
  ctx.fillStyle = 'rgba(232, 214, 172, 0.55)';
  ctx.fillRect(-72, -14, 144, 28);
  ctx.strokeStyle = 'rgba(180, 162, 120, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-72, -14, 144, 28);
  ctx.restore();

  // Stylish handwritten section tag
  ctx.font = '700 32px "Caveat", cursive, sans-serif';
  ctx.fillStyle = '#147a4b';
  ctx.fillText('📌 About Me', 118, 80);

  // Editorial serif headline (measured dynamically so words never overlap)
  ctx.font = '700 38px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#183a6e';
  const headlinePrefix = 'Meet the Developer ';
  ctx.fillText(headlinePrefix, 118, 130);
  const prefixWidth = ctx.measureText(headlinePrefix).width;

  ctx.font = 'italic 600 34px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#2d5ca8';
  ctx.fillText('Behind the Code', 118 + prefixWidth, 130);

  // Subtle accent underline under headline
  const lineGrad = ctx.createLinearGradient(118, 0, 520, 0);
  lineGrad.addColorStop(0, '#147a4b');
  lineGrad.addColorStop(0.5, '#2d5ca8');
  lineGrad.addColorStop(1, 'rgba(45, 92, 168, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 144);
  ctx.lineTo(520, 144);
  ctx.stroke();

  // Helper to draw wrapped rich text with optional highlight pill/underline
  function drawParagraph(segments, x, startY, maxWidth, lineHeight) {
    let cursorX = x;
    let cursorY = startY;

    for (const seg of segments) {
      ctx.font = seg.font;
      const words = seg.text.split(' ');
      for (let i = 0; i < words.length; i++) {
        const piece = (i === 0 ? '' : ' ') + words[i];
        const pieceWidth = ctx.measureText(piece).width;

        if (cursorX + pieceWidth > x + maxWidth && cursorX > x) {
          cursorX = x;
          cursorY += lineHeight;
          const trimmed = words[i];
          const trimmedWidth = ctx.measureText(trimmed).width;
          if (seg.highlightBg) {
            ctx.fillStyle = seg.highlightBg;
            ctx.fillRect(cursorX - 4, cursorY - 22, trimmedWidth + 8, 28);
          }
          ctx.fillStyle = seg.color;
          ctx.fillText(trimmed, cursorX, cursorY);
          cursorX += trimmedWidth;
        } else {
          if (seg.highlightBg && words[i].length > 0) {
            const leadSpace = i === 0 ? 0 : ctx.measureText(' ').width;
            ctx.fillStyle = seg.highlightBg;
            ctx.fillRect(cursorX + leadSpace - 3, cursorY - 22, pieceWidth - leadSpace + 6, 28);
          }
          ctx.fillStyle = seg.color;
          ctx.fillText(piece, cursorX, cursorY);
          cursorX += pieceWidth;
        }
      }
    }
    return cursorY + lineHeight;
  }

  const baseFont = '400 22px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const semiBold = '600 22px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const boldGreen = '700 23px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const ink = '#242320';
  const mutedInk = '#3c3934';
  const green = '#106e43';
  const blue = '#1e4b94';

  const paragraphs = [
    [
      { text: "Hey there! 👋 I'm ", font: baseFont, color: ink },
      { text: 'Ayush', font: boldGreen, color: green, highlightBg: 'rgba(20, 122, 75, 0.12)' },
      { text: ' — an engineering student exploring the world of ', font: baseFont, color: ink },
      { text: 'AI/ML 🤖', font: semiBold, color: blue, highlightBg: 'rgba(45, 92, 168, 0.10)' },
      { text: ' and ', font: baseFont, color: ink },
      { text: 'Open Source 💻', font: semiBold, color: green, highlightBg: 'rgba(20, 122, 75, 0.10)' },
      { text: ' with strong curiosity and execution focus.', font: baseFont, color: ink }
    ],
    [
      {
        text: '💡 I focus on building practical solutions, strengthening core fundamentals, and understanding how intelligent systems solve real-world problems 🚀.',
        font: baseFont,
        color: mutedInk
      }
    ],
    [
      {
        text: '🌱 Committed to continuous learning, I actively explore new technologies, refine problem-solving ability, and contribute to meaningful open-source initiatives.',
        font: baseFont,
        color: mutedInk
      }
    ],
    [
      {
        text: '🏆 Beyond tech, I’m a sports enthusiast 🏃‍♂️ who believes peak performance comes from balancing mind and body.',
        font: baseFont,
        color: mutedInk
      }
    ],
    [
      {
        text: '🌐 Open to collaborations in ',
        font: baseFont,
        color: ink
      },
      {
        text: 'AI/ML & Open Source',
        font: semiBold,
        color: blue
      },
      {
        text: ' — let’s build something impactful.',
        font: baseFont,
        color: ink
      }
    ]
  ];

  let y = 204;
  for (const para of paragraphs) {
    y = drawParagraph(para, 118, y, width - 178, 36);
    y += 18;
  }

  // Stylish handwritten signature
  ctx.font = '700 34px "Caveat", cursive, sans-serif';
  ctx.fillStyle = '#183a6e';
  ctx.fillText('— Ayush ✨', width - 255, height - 76);

  // Subtle interactive footer hint
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#8b8273';
  ctx.fillText('✋ Hold & drag paper to crumple  •  Release to restore', 118, height - 40);

  return canvas;
}

const stage = document.getElementById('about-paper-stage');
const winAbout = document.getElementById('win-about');
let paperInstance = null;

async function waitForFonts() {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready,
    new Promise(resolve => setTimeout(resolve, 600))
  ]);
}

async function mountOrRefreshAboutPaper() {
  if (!stage) return;
  if (!paperInstance) {
    await waitForFonts();
    const canvasSource = createAboutPaperCanvas();
    paperInstance = createPaperCrumple(stage, {
      canvasSource,
      alt: 'About Me interactive paper',
      width: 500,
      height: 460,
      sceneHeight: '100%',
      releaseBehavior: 'restore',
      crumpleAmount: 0.85,
      crumpleDuration: 0.55,
      releaseDuration: 0.4,
      foldCount: 6,
      foldSharpness: 0.6,
      wrinkleDepth: 0.65,
      creaseStrength: 0.18,
      paperColor: '#f4f0e8',
      paperTexture: 0.08,
      draggable: true,
      returnToOrigin: true,
      imageFit: 'contain',
      roughness: 0.92,
      lightIntensity: 1.8,
      lightAngle: -35,
      shadow: true,
      shadowOpacity: 0.16,
      dragRotation: 10,
      dragRadius: 180,
      rotation: 0,
      seed: 7,
      detail: 64,
      disabled: false
    });
  } else {
    paperInstance.reset();
    paperInstance.resize();
  }
}

if (winAbout) {
  const observer = new MutationObserver(() => {
    if (winAbout.style.display === 'block') {
      requestAnimationFrame(() => {
        mountOrRefreshAboutPaper();
      });
    }
  });
  observer.observe(winAbout, { attributes: true, attributeFilter: ['style'] });
}

window.addEventListener('win-about-open', () => {
  requestAnimationFrame(() => {
    mountOrRefreshAboutPaper();
  });
});
