#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 720.

Cena: painel de corrida (pista escura, raias por categoria, cronômetros,
bandeiras do orçamento e voltas por commit) desenhada com PIL a partir
dos dados reais da demo (`bin/ara720 demo --json`). O GIF tem 12 quadros:
os carros avançam pela raia até a posição da nota, os ponteiros dos
cronômetros giram e as bandeiras tremulam.
"""

import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
LARGURA, ALTURA = 820, 460
QUADROS = 12

ASFALTO = (25, 28, 35)
ASFALTO_CLARO = (38, 42, 51)
BORDA = (58, 63, 77)
TEXTO = (232, 236, 243)
CINZA = (154, 163, 178)
AMARELO = (255, 214, 10)
VERMELHO = (230, 57, 70)
VERDE = (53, 199, 89)
CATEGORIAS = [
    ("performance", "Performance", VERMELHO),
    ("acessibilidade", "Acessibilidade", (42, 157, 143)),
    ("boasPraticas", "Boas práticas", (233, 196, 106)),
    ("seo", "SEO", (76, 201, 240)),
]

FONTES = "/usr/share/fonts/truetype/dejavu"


def fonte(nome, tamanho):
    return ImageFont.truetype(f"{FONTES}/{nome}", tamanho)


def dados_demo():
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara720"), "demo", "--json"],
        capture_output=True, text=True, check=True,
    )
    return json.loads(saida.stdout)


def quadriculada(d, x0, y0, x1, y1, casa=13):
    for y in range(y0, y1, casa):
        for x in range(x0, x1, casa):
            cor = (244, 244, 244) if ((x - x0) // casa + (y - y0) // casa) % 2 == 0 else (16, 17, 20)
            d.rectangle([x, y, min(x + casa, x1) - 1, min(y + casa, y1) - 1], fill=cor)


def cronometro(d, cx, cy, raio, nota, cor, progresso):
    d.rounded_rectangle([cx - 9, cy - raio - 12, cx + 9, cy - raio - 2], 3, fill=CINZA)
    d.ellipse([cx - raio, cy - raio, cx + raio, cy + raio],
              fill=(248, 249, 250), outline=BORDA, width=4)
    for i in range(11):
        a = math.radians(-120 + i * 24)
        r1, r2 = raio - 5, raio - (13 if i % 5 == 0 else 9)
        d.line([cx + r1 * math.sin(a), cy - r1 * math.cos(a),
                cx + r2 * math.sin(a), cy - r2 * math.cos(a)], fill=CINZA, width=2)
    angulo = math.radians(-120 + (nota * progresso / 100) * 240)
    ponta = (cx + (raio - 12) * math.sin(angulo), cy - (raio - 12) * math.cos(angulo))
    base1 = (cx + 5 * math.cos(angulo), cy + 5 * math.sin(angulo))
    base2 = (cx - 5 * math.cos(angulo), cy - 5 * math.sin(angulo))
    d.polygon([ponta, base1, base2], fill=cor)
    d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=ASFALTO)
    texto = str(round(nota * progresso))
    f = fonte("DejaVuSansMono-Bold.ttf", 17)
    caixa = d.textbbox((0, 0), texto, font=f)
    d.text((cx - (caixa[2] - caixa[0]) / 2, cy + raio * 0.42), texto, font=f, fill=ASFALTO)


def bandeira(d, x, y, verde, fase):
    d.rectangle([x, y, x + 3, y + 44], fill=CINZA)
    onda = math.sin(fase) * 3
    cor = VERDE if verde else VERMELHO
    d.polygon([(x + 3, y + 1), (x + 34, y + 5 + onda), (x + 27, y + 13 + onda),
               (x + 34, y + 21 + onda), (x + 3, y + 25)], fill=cor)


def desenhar(demo, progresso, fase):
    img = Image.new("RGB", (LARGURA, ALTURA), ASFALTO)
    d = ImageDraw.Draw(img)
    notas = demo["auditoria"]["notas"]
    resultado = demo["resultadoOrcamento"]
    analise = demo["analise"]

    quadriculada(d, 0, 0, LARGURA, 22)
    d.rectangle([0, 22, LARGURA, 25], fill=VERMELHO)
    quadriculada(d, 0, ALTURA - 22, LARGURA, ALTURA)
    d.rectangle([0, ALTURA - 25, LARGURA, ALTURA - 22], fill=VERMELHO)

    titulo = fonte("DejaVuSans-Bold.ttf", 30)
    d.text((28, 38), "ARA 720 · LIGHTHOUSE CI", font=titulo, fill=TEXTO)
    d.text((28, 74), "Performance a cada commit — estimativa local, sem Chrome nem rede",
           font=fonte("DejaVuSans-Oblique.ttf", 14), fill=AMARELO)

    # Pista com raias (esquerda).
    pista_x0, pista_x1, pista_y = 28, 548, 104
    d.rounded_rectangle([pista_x0, pista_y, pista_x1, pista_y + 180], 8,
                        fill=ASFALTO_CLARO, outline=BORDA, width=2)
    rotulo = fonte("DejaVuSans-Bold.ttf", 13)
    mono = fonte("DejaVuSansMono-Bold.ttf", 17)
    for i, (chave, nome, cor) in enumerate(CATEGORIAS):
        nota = notas[chave]
        y = pista_y + 25 + i * 43
        d.text((pista_x0 + 14, y - 8), nome.upper(), font=rotulo, fill=(200, 208, 220))
        trilha_x0, trilha_x1 = pista_x0 + 148, pista_x1 - 84
        for x in range(trilha_x0, trilha_x1 - 12, 26):
            d.line([x, y, x + 13, y], fill=(140, 148, 165), width=3)
        quadriculada(d, trilha_x1 + 4, y - 14, trilha_x1 + 18, y + 14, casa=7)
        pos = trilha_x0 + (trilha_x1 - trilha_x0) * (nota * progresso / 100)
        d.polygon([(pos - 26, y - 10), (pos + 8, y - 10), (pos + 24, y),
                   (pos + 8, y + 10), (pos - 26, y + 10), (pos - 18, y)], fill=cor)
        valor = str(round(nota * progresso))
        caixa = d.textbbox((0, 0), valor, font=mono)
        d.text((pos - 6 - (caixa[2] - caixa[0]) / 2, y - 10), valor,
               font=fonte("DejaVuSansMono-Bold.ttf", 14), fill=(255, 255, 255))
        d.text((pista_x1 - 42, y - 10), str(nota), font=mono, fill=AMARELO)
        if i < 3:
            for x in range(pista_x0 + 12, pista_x1 - 12, 18):
                d.line([x, y + 22, x + 9, y + 22], fill=(90, 97, 112), width=2)

    # Cronômetros 2x2 (direita).
    for i, (chave, _nome, cor) in enumerate(CATEGORIAS):
        cx = 640 + (i % 2) * 118
        cy = 152 + (i // 2) * 110
        cronometro(d, cx, cy, 42, notas[chave], cor, progresso)

    # Bandeiras do orçamento (embaixo, esquerda).
    by = 306
    veredito = "BANDEIRA VERDE — ORÇAMENTO APROVADO" if resultado["aprovado"] \
        else f"BANDEIRA VERMELHA — {resultado['violacoes']} VIOLAÇÕES"
    d.text((28, by), veredito, font=fonte("DejaVuSans-Bold.ttf", 16),
           fill=VERDE if resultado["aprovado"] else (255, 89, 100))
    for i, item in enumerate(resultado["itens"]):
        bandeira(d, 34 + i * 46, by + 30, item["passou"], fase + i * 0.7)
    d.text((28, by + 82),
           f"{len(resultado['itens']) - resultado['violacoes']}/{len(resultado['itens'])} itens dentro do orçamento",
           font=fonte("DejaVuSans.ttf", 13), fill=CINZA)

    # Voltas por commit (embaixo, direita).
    vx = 580
    d.text((vx, by), "VOLTAS POR COMMIT", font=fonte("DejaVuSans-Bold.ttf", 16), fill=TEXTO)
    for i, volta in enumerate(analise["porCommit"]):
        x = vx + i * 38
        cor = VERDE if volta["aprovado"] else VERMELHO
        d.ellipse([x, by + 34, x + 16, by + 50], fill=cor)
        d.text((x - 4, by + 56), volta["commit"][:4],
               font=fonte("DejaVuSansMono.ttf", 11), fill=(76, 201, 240))
        d.text((x - 7, by + 72), f"{volta['notaMedia']:.1f}".replace(".", ","),
               font=fonte("DejaVuSansMono-Bold.ttf", 11), fill=AMARELO)
    d.text((vx, by + 94),
           f"tendência {analise['tendencia']} · média +{str(analise['delta']['media']).replace('.', ',')}",
           font=fonte("DejaVuSans.ttf", 13), fill=CINZA)
    return img


def main():
    demo = dados_demo()
    quadros = []
    for i in range(QUADROS):
        t = i / (QUADROS - 1)
        progresso = 1 - (1 - t) ** 3  # aceleração de largada, freia na chegada
        quadros.append(desenhar(demo, progresso, fase=i * 0.9))
    quadros[-1].save(RAIZ / "assets" / "print.png")
    quadros[0].save(
        RAIZ / "assets" / "demo.gif",
        save_all=True, append_images=quadros[1:],
        duration=130, loop=0,
    )
    print(f"print.png e demo.gif ({QUADROS} quadros) gerados em assets/")


if __name__ == "__main__":
    main()
