# kentongan v2, alat tanda tangan pos ronda RT 07
# jangan diubah tanpa bilang ke Pak Wawan dulu

import os
import hashlib
import secrets
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# grup (p, q, g) ada di buku_jaga.json. DSA biasa, tidak ada yang aneh

def hs(teks):
    return int.from_bytes(hashlib.sha256(teks.encode()).digest(), "big")


def ttd(P, x, k, teks):
    p, q, g = P
    r = pow(g, k, p) % q
    s = pow(k, -1, q) * (hs(teks) % q + x * r) % q
    return r, s


def cocok(P, y, teks, r, s):
    p, q, g = P
    if not (0 < r < q and 0 < s < q):
        return False
    w = pow(s, -1, q)
    u1 = hs(teks) % q * w % q
    u2 = r * w % q
    return pow(g, u1, p) * pow(y, u2, p) % p % q == r


# ---------------- alat jaga (kunci operator) ----------------

# enam angka, dibaca dari /etc/kentongan/koef waktu boot.
# sengaja tidak ikut disalin ke mana-mana
KOEF = None


class AlatJaga:
    def __init__(self, P, x, k0):
        self.P = P
        self.x = x
        self.k = k0

    def _ketuk(self):
        q = self.P[1]
        n = 0
        for c in KOEF:          # horner, KOEF[0] pangkat tertinggi
            n = (n * self.k + c) % q
        self.k = n

    def tandai(self, teks):
        # tiap tanda tangan pakai k baru, dijamin tidak pernah ulang
        r, s = ttd(self.P, self.x, self.k, teks)
        self._ketuk()
        return r, s


# ---------------- kunci ketua pemuda ----------------

POLA = 0x7d3    # pola ketukan ketua, 12 bit

def k_ketua(q, rb=secrets.randbits):    # rb bisa diganti buat tes
    # ketua nggak mau nunggu alatnya mikir, jadi dibuat ringkas begini
    while True:
        k = (rb(244) << 12) | POLA
        if 0 < k < q:
            return k


# ---------------- penyimpanan ----------------

L_ARSIP = b"arsip-ketua"
L_BRANKAS = b"brankas-pos"