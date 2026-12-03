"""Gera as imagens e o GIF do README a partir do build rodando em http://localhost:4173.

Uso: npm run build && npm run preview -- --port 4173 &   depois   python3 scripts/screenshots.py [chrome]
"""
import pathlib
import shutil
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
docs = root / "docs"
docs.mkdir(exist_ok=True)
fx = root / "e2e" / "fixtures"
url = "http://localhost:4173/"
chrome = sys.argv[1] if len(sys.argv) > 1 else None


def sample(page):
    page.get_by_role("button", name="Ver com um extrato de exemplo").click()
    page.get_by_role("heading", name="Suas assinaturas e tarifas custam").wait_for()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=chrome)

    # Tela inicial e resultado (desktop)
    page = browser.new_page(viewport={"width": 1280, "height": 860}, device_scale_factor=2)
    page.goto(url)
    page.wait_for_timeout(600)
    page.screenshot(path=str(docs / "inicio.png"))
    sample(page)
    page.wait_for_timeout(1500)
    page.screenshot(path=str(docs / "total.png"))

    # Relatório com duas assinaturas marcadas e o histórico do Spotify aberto
    page.get_by_role("checkbox", name="Vou cancelar Netflix").check()
    page.get_by_role("checkbox", name="Vou cancelar Max").check()
    page.get_by_role("button", name="Spotify", exact=True).click()
    page.get_by_role("region", name="Tudo que se repete").scroll_into_view_if_needed()
    page.evaluate("window.scrollBy(0, -24)")
    page.mouse.move(0, 0)
    page.wait_for_timeout(500)
    page.screenshot(path=str(docs / "relatorio.png"))
    page.close()

    # Tempo de leitura de três arquivos de bancos diferentes (um deles PDF com senha)
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    page.goto(url)
    page.wait_for_timeout(500)
    t = time.time()
    page.get_by_test_id("file-input").first.set_input_files([str(fx / n) for n in ["nubank-conta.csv", "itau-extrato.ofx"]])
    page.get_by_role("heading", name="Suas assinaturas e tarifas custam").wait_for()
    print(f"CSV + OFX analisados em {(time.time() - t) * 1000:.0f} ms")
    page.close()

    # Celular, claro e escuro
    for scheme in ("light", "dark"):
        phone = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True, color_scheme=scheme)
        phone.goto(url)
        sample(phone)
        phone.wait_for_timeout(1500)
        phone.screenshot(path=str(docs / f"celular-{'claro' if scheme == 'light' else 'escuro'}.png"))
        phone.close()

    # GIF: do extrato ao quanto sobra
    video_dir = root / "test-results" / "video"
    shutil.rmtree(video_dir, ignore_errors=True)
    ctx = browser.new_context(viewport={"width": 1100, "height": 900}, record_video_dir=str(video_dir), record_video_size={"width": 1100, "height": 900})
    page = ctx.new_page()
    page.goto(url)
    page.wait_for_timeout(1600)
    sample(page)
    page.wait_for_timeout(2600)
    page.mouse.wheel(0, 560)
    page.wait_for_timeout(2400)
    page.get_by_role("region", name="Tudo que se repete").scroll_into_view_if_needed()
    page.wait_for_timeout(1200)
    for name in ("Netflix", "Max", "Globoplay"):
        page.get_by_role("checkbox", name=f"Vou cancelar {name}").check()
        page.wait_for_timeout(900)
    page.wait_for_timeout(1800)
    ctx.close()
    video = next(video_dir.glob("*.webm"))
    palette = video_dir / "palette.png"
    filters = "fps=8,scale=760:-1:flags=lanczos"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-vf", f"{filters},palettegen=stats_mode=diff", str(palette)], check=True)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(palette), "-lavfi", f"{filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", str(docs / "demo.gif")],
        check=True,
    )
    browser.close()
print("ok", sorted(f.name for f in docs.iterdir()))
