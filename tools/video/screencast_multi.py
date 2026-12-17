# Tuto filmé d'un outil web : Playwright pilote la vraie page image par image (curseur, clics, saisie, défilement),
# avec des surimpressions (projecteur, légendes, étape, cartes de titre). Une vidéo .mp4 par scène.
# Usage : screencast.py <scenario.py> stills | full [n° de scènes]
#   Le scénario définit NAME, URL, FILES (fichiers à importer), scenes(D) et DEFAULT_DURS.
#   DURS (JSON) dans l'environnement cale les scènes sur la voix ; sorties dans $VIDEO_WORK.
import asyncio, json, os, subprocess, sys, math, importlib.util
from playwright.async_api import async_playwright

FPS = 30
W, H = 1280, 720          # viewport CSS ; rendu en 1920 × 1080 (facteur 1,5)
spec = importlib.util.spec_from_file_location('scenario', sys.argv[1]); SC = importlib.util.module_from_spec(spec); spec.loader.exec_module(SC)
OUT = os.environ.get('VIDEO_WORK', os.getcwd()); NAME = SC.NAME
URL = os.environ.get('URL', SC.URL)

OVERLAY = r"""
(() => {
  const css = `
  #tt-root { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; font-family: "Inter", system-ui, sans-serif; }
  #tt-spot { position: fixed; border-radius: 14px; box-shadow: 0 0 0 4px #2f5d50, 0 0 0 9999px rgba(10, 16, 34, .45); opacity: 0; }
  #tt-cap { position: fixed; max-width: 420px; padding: 12px 16px; border-radius: 12px; background: #101935; color: #fff; font-size: 17px; font-weight: 700; line-height: 1.35; box-shadow: 0 16px 30px -14px rgba(0,0,0,.6); opacity: 0; }
  #tt-cap b { color: #f0c04f; }
  #tt-cursor { position: fixed; width: 26px; height: 34px; left: 0; top: 0; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  #tt-ripple { position: fixed; width: 44px; height: 44px; border-radius: 50%; border: 3px solid #2f5d50; opacity: 0; }
  #tt-card { position: fixed; inset: 0; background: radial-gradient(circle at 30% 20%, #3b7a68, #12261f 75%); color: #fff; display: grid; place-content: center; text-align: center; gap: 18px; opacity: 0; }
  #tt-card .k { font: 700 15px ui-monospace, Menlo, monospace; letter-spacing: .14em; color: #f0c04f; }
  #tt-card .hands { display: flex; gap: 14px; justify-content: center; align-items: end; }
  #tt-card .hands svg { width: 46px; height: 48px; fill: #f0c04f; }
  #tt-card .hands svg.dim { fill: rgba(240,192,79,.3); }
  #tt-card h1 { margin: 0; font-size: 64px; letter-spacing: -.02em; line-height: 1.05; }
  #tt-card p { margin: 0; font-size: 24px; color: #dfe5ff; font-weight: 600; }
  #tt-card .u { margin-top: 10px; font: 700 22px ui-monospace, Menlo, monospace; color: #fff; background: rgba(255,255,255,.12); padding: 10px 18px; border-radius: 10px; justify-self: center; }
  #tt-card .bars { display: flex; gap: 8px; align-items: end; justify-content: center; height: 90px; }
  #tt-card .bars i { width: 22px; border-radius: 5px 5px 0 0; background: #7b96ff; }
  #tt-step { position: fixed; left: 50%; top: 14px; transform: translateX(-50%); padding: 8px 18px; border-radius: 999px; background: #2f5d50; color: #fff; font-weight: 800; font-size: 15px; opacity: 0; }
  `;
  const st = document.createElement('style'); st.textContent = css; document.documentElement.append(st);
  const root = document.createElement('div'); root.id = 'tt-root';
  root.innerHTML = `<div id="tt-spot"></div><div id="tt-cap"></div><div id="tt-step"></div><div id="tt-ripple"></div>
    <svg id="tt-cursor" viewBox="0 0 26 34"><path d="M2 2v26l7-6 5 10 5-2-5-10h9z" fill="#fff" stroke="#101935" stroke-width="2.2" stroke-linejoin="round"/></svg>
    <div id="tt-card"></div>`;
  const add = () => document.body ? document.body.append(root) : requestAnimationFrame(add); add();
  const rect = (sels, pad) => {
    let r = null;
    for (const s of [].concat(sels)) { const el = document.querySelector(s); if (!el) continue; const b = el.getBoundingClientRect();
      r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; }
    return r && { l: r.l - pad, t: r.t - pad, w: r.r - r.l + 2 * pad, h: r.b - r.t + 2 * pad };
  };
  window.TT = {
    pt(sel, fx = .5, fy = .5) { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width * fx, b.top + b.height * fy]; },
    top(sel, off) { const el = document.querySelector(sel); return el.getBoundingClientRect().top + scrollY - off; },
    apply(s) {
      const $ = (id) => document.getElementById(id);
      if (s.scroll != null) window.scrollTo(0, s.scroll);
      const c = $('tt-cursor'); c.style.transform = `translate(${s.cx - 3}px, ${s.cy - 2}px) scale(${s.press ? .86 : 1})`; c.style.opacity = s.cursor;
      const rp = $('tt-ripple'); rp.style.opacity = s.rip ? 1 - s.rip : 0; rp.style.left = `${s.rx - 22}px`; rp.style.top = `${s.ry - 22}px`; rp.style.transform = `scale(${.4 + 1.2 * (s.rip || 0)})`;
      const sp = $('tt-spot'); const r = s.spot && rect(s.spot, s.pad ?? 8);
      if (r) { Object.assign(sp.style, { left: r.l + 'px', top: r.t + 'px', width: r.w + 'px', height: r.h + 'px', opacity: s.spotO }); } else sp.style.opacity = 0;
      const cap = $('tt-cap'); if (s.cap && r) {
        cap.innerHTML = s.cap; const below = r.t + r.h + 16 + 80 < innerHeight && s.capAt !== 'above';
        let x = Math.min(Math.max(16, s.capAt === 'right' ? r.l + r.w + 16 : r.l), innerWidth - 436);
        let y = s.capAt === 'right' ? r.t : below ? r.t + r.h + 14 : r.t - 14 - cap.offsetHeight;
        Object.assign(cap.style, { left: x + 'px', top: Math.max(12, y) + 'px', opacity: s.capO, transform: `translateY(${(1 - s.capO) * 8}px)` });
      } else cap.style.opacity = 0;
      const step = $('tt-step'); step.textContent = s.step || ''; step.style.opacity = s.step ? s.stepO : 0;
      const card = $('tt-card'); if (s.card) { if (card.dataset.k !== s.card.k) { card.innerHTML = s.card.html; card.dataset.k = s.card.k; } card.style.opacity = s.cardO; } else card.style.opacity = 0;
    },
  };
})();
"""

ease = lambda x: 0 if x <= 0 else 1 if x >= 1 else (4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2)
clamp = lambda x: max(0., min(1., x))
fade = lambda t, a, b, f=.35: clamp((t - a) / f) * clamp((b - t) / f)

async def main():
    mode = sys.argv[2]
    D = json.loads(os.environ['DURS']) if os.environ.get('DURS') else SC.DEFAULT_DURS
    S = SC.scenes(D)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1.5, permissions=['clipboard-read', 'clipboard-write'], color_scheme='light')
        pg = await ctx.new_page()
        await pg.goto(URL, wait_until='networkidle'); await pg.evaluate("localStorage.clear(); sessionStorage.clear()")
        peers = [await ctx.new_page() for _ in range(getattr(SC, 'PEERS', 0))]
        await pg.bring_to_front()   # l'onglet filmé doit rester au premier plan, sinon ses animations se figent
        CODE = ['']
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL, wait_until='networkidle'); await pg.evaluate(OVERLAY); await pg.wait_for_timeout(400)
        cur = [W * .62, H * 1.05]; scroll = 0.0
        only = ([int(x) for x in sys.argv[3:]] or range(len(S))) if mode == 'full' else range(len(S))
        stills = []
        for si, (dur, ev) in enumerate(S):
            n = round(dur * FPS); done = set(); moves = {}; scrolls = {}
            want = si in only
            ff = None
            if mode == 'full' and want:
                tmp = f'{OUT}/{NAME}-{si}.tmp.mp4'
                ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp], stdin=subprocess.PIPE)
            snap = {round(dur * .7 * FPS)} if mode == 'stills' else set()
            for f in range(n):
                t = f / FPS
                st = {'cursor': 1, 'press': False, 'rip': 0, 'rx': 0, 'ry': 0, 'spot': None, 'spotO': 0, 'cap': None, 'capO': 0, 'step': None, 'stepO': 0, 'card': None, 'cardO': 0}
                for k, e in enumerate(ev):
                    kind = e[0]
                    if kind == 'card':
                        _, card, a, z = e; o = fade(t, a, z, .5)
                        if o > 0: st['card'] = card; st['cardO'] = o
                    elif kind in ('stepl', 'stepl2'):
                        _, txt, a, z = e; o = fade(t, a, z, .3)
                        if o > 0: st['step'] = txt; st['stepO'] = o
                    elif kind == 'spot':
                        _, sels, a, z, cap, at, pad = e; o = fade(t, a, z, .3)
                        if o > 0: st.update(spot=sels, spotO=o, pad=pad, cap=cap, capO=o if cap else 0, capAt=at)
                    elif kind == 'scroll' and t >= e[2]:
                        _, sel, a, d, off = e
                        if k not in scrolls: scrolls[k] = (scroll, 0 if sel == 'body' else await pg.evaluate(f'TT.top({json.dumps(sel)}, {off})'))
                        s0, s1 = scrolls[k]; scroll = s0 + (s1 - s0) * ease((t - a) / d) if t < a + d else s1
                    elif kind == 'scrollrel' and t >= e[2]:
                        _, dy, a, d = e
                        if k not in scrolls: scrolls[k] = (scroll, scroll + dy)
                        s0, s1 = scrolls[k]; scroll = s0 + (s1 - s0) * ease((t - a) / d) if t < a + d else s1
                    elif kind == 'move' and t >= e[2]:
                        sel, a, d = e[1], e[2], e[3]; fx = e[4] if len(e) > 4 else .5; fy = e[5] if len(e) > 5 else .5
                        if k not in moves: moves[k] = list(cur)
                        tgt = await pg.evaluate(f'TT.pt({json.dumps(sel)}, {fx}, {fy})')
                        if tgt:
                            q = ease((t - a) / d) if t < a + d else 1
                            cur = [moves[k][0] + (tgt[0] - moves[k][0]) * q, moves[k][1] + (tgt[1] - moves[k][1]) * q - math.sin(math.pi * q) * 20]
                    elif kind == 'click' and t >= e[2]:
                        dt = t - e[2]
                        if dt < .45: st.update(rip=dt / .45, rx=cur[0], ry=cur[1], press=dt < .15)
                        if k not in done:
                            done.add(k); sel = e[1]
                            if sel != '#drop': await pg.evaluate(f'document.querySelector({json.dumps(sel)}).click()')
                    elif kind == 'type' and t >= e[3]:
                        _, sel, txt, a, cps = e; m = min(len(txt), int((t - a) * cps) + 1)
                        if done.__contains__((k, m)) is False:
                            done.add((k, m))
                            await pg.evaluate(f'(() => {{ const el = document.querySelector({json.dumps(sel)}); el.focus(); el.value = {json.dumps(txt[:m])}; el.dispatchEvent(new Event("input", {{ bubbles: true }})); }})()')
                    elif kind == 'set' and t >= e[3] and k not in done:
                        done.add(k); _, sel, val, a = e
                        await pg.evaluate(f'(() => {{ const el = document.querySelector({json.dumps(sel)}); el.value = {json.dumps(val)}; el.dispatchEvent(new Event("change", {{ bubbles: true }})); }})()')
                    elif kind == 'date' and t >= e[3] and k not in done:
                        done.add(k); _, sel, days, a = e
                        await pg.evaluate(f'(() => {{ const el = document.querySelector({json.dumps(sel)}); const d = new Date(); d.setDate(d.getDate() + {days}); el.value = d.toISOString().slice(0, 10); el.dispatchEvent(new Event("input", {{ bubbles: true }})); el.dispatchEvent(new Event("change", {{ bubbles: true }})); }})()')
                    elif kind == 'file' and t >= e[-1] and k not in done:
                        done.add(k); await pg.set_input_files(e[1], SC.FILES[e[2]] if len(e) > 3 else list(SC.FILES.values())[0])
                    elif kind == 'code' and t >= e[1] and k not in done:
                        done.add(k); CODE[0] = (await pg.evaluate("document.getElementById('join-code').textContent")).strip()
                    elif kind == 'nav' and t >= e[2] and k not in done:
                        done.add(k); await pg.goto(URL.split('?')[0] + e[1].format(code=CODE[0]), wait_until='networkidle')
                        await pg.evaluate(OVERLAY); await pg.wait_for_timeout(300); scroll = 0.0
                    elif kind == 'peers' and t >= e[2] and k not in done:
                        done.add(k)
                        for q in peers: await q.goto(URL.split('?')[0] + e[1].format(code=CODE[0]), wait_until='networkidle')
                        await pg.bring_to_front()
                        await pg.wait_for_timeout(300)
                    elif kind == 'peer' and t >= e[3] and k not in done:
                        done.add(k); await peers[e[1]].evaluate(e[2]); await pg.wait_for_timeout(120)
                    elif kind == 'js' and t >= e[2] and k not in done:
                        done.add(k); await pg.evaluate(e[1])
                    elif kind == 'open' and t >= e[2] and k not in done:
                        done.add(k); await pg.evaluate(f'document.querySelector({json.dumps(e[1])}).open = true')
                st.update(cx=cur[0], cy=cur[1], scroll=scroll)
                await pg.evaluate(f'TT.apply({json.dumps(st)})')
                if ff:
                    ff.stdin.write(await pg.screenshot(type='jpeg', quality=92))
                if f in snap:
                    path = f'{OUT}/{NAME}-still-{si}.png'; await pg.screenshot(path=path); stills.append(path)
            if ff:
                ff.stdin.close(); ff.wait()
                if ff.returncode == 0: os.replace(f'{OUT}/{NAME}-{si}.tmp.mp4', f'{OUT}/{NAME}-{si}.mp4')
                print('scène', si, n, 'images', flush=True)
        if stills:
            from PIL import Image
            sh = Image.new('RGB', (1280, 360 * ((len(stills) + 1) // 2)), 'white')
            for k, f in enumerate(stills): sh.paste(Image.open(f).resize((640, 360)), ((k % 2) * 640, (k // 2) * 360))
            sh.save(f'{OUT}/{NAME}-planche.png'); print('planche :', f'{OUT}/{NAME}-planche.png')
        print('erreurs de page :', errs)
        await b.close()

asyncio.run(main())
